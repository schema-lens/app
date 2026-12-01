package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.edges.DataModelEdgeIdentifyingCycleException
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.fields.DataModelNodeField
import dev.zemco.schemalens.modeling.fields.fieldNameKey
import dev.zemco.schemalens.modeling.nodes.DataModelNode
import dev.zemco.schemalens.modeling.nodes.fieldsAwaitingInsert
import java.util.PriorityQueue
import java.util.TreeMap
import org.springframework.stereotype.Service

@Service
class DataModelCascadeServiceImpl : DataModelCascadeService {

    override fun edgesInCascadeScope(startNode: DataModelNode): List<DataModelEdge> =
        edgesInCascadeScope(listOf(startNode))

    override fun edgesInCascadeScope(startNodes: Collection<DataModelNode>): List<DataModelEdge> {
        if (startNodes.isEmpty()) {
            return emptyList()
        }

        val model = startNodes.first().model

        val result = mutableListOf<DataModelEdge>()
        val visitedNodeIds = mutableSetOf<Long>()
        val outgoingEdgesByFromNodeId = model.edges.groupBy { it.fromNodeId }

        val queue = ArrayDeque<Long>()
        startNodes.forEach { queue.addLast(it.id!!) }

        while (queue.isNotEmpty()) {
            val currentNodeId = queue.removeFirst()

            if (!visitedNodeIds.add(currentNodeId)) {
                continue
            }

            val outgoingEdges = outgoingEdgesByFromNodeId[currentNodeId].orEmpty()

            outgoingEdges.forEach { edge ->
                result.add(edge)

                if (edge.isIdentifying) {
                    queue.addLast(edge.toNodeId)
                }
            }
        }

        return orderEdgesByIdentifyingDependencies(result, visitedNodeIds)
    }

    private fun orderEdgesByIdentifyingDependencies(
        edges: List<DataModelEdge>,
        nodeIds: Set<Long>,
    ): List<DataModelEdge> {
        val outgoingEdgesByFromNodeId = edges.groupBy { it.fromNodeId }
        val incomingIdentifyingCounts = nodeIds.associateWith { 0 }.toMutableMap()

        edges.asSequence().filter { it.isIdentifying }.forEach { edge ->
            incomingIdentifyingCounts[edge.toNodeId] = incomingIdentifyingCounts.getValue(edge.toNodeId) + 1
        }

        val readyNodeIds = PriorityQueue(incomingIdentifyingCounts.filterValues { it == 0 }.keys)
        val orderedEdges = mutableListOf<DataModelEdge>()
        var processedNodeCount = 0

        while (readyNodeIds.isNotEmpty()) {
            val nodeId = readyNodeIds.remove()
            processedNodeCount++

            for (edge in outgoingEdgesByFromNodeId[nodeId].orEmpty().sortedBy { it.id }) {
                orderedEdges.add(edge)
                if (edge.isIdentifying) {
                    val remaining = incomingIdentifyingCounts.getValue(edge.toNodeId) - 1
                    incomingIdentifyingCounts[edge.toNodeId] = remaining
                    if (remaining == 0) {
                        readyNodeIds.add(edge.toNodeId)
                    }
                }
            }
        }

        if (processedNodeCount != nodeIds.size) {
            throw DataModelEdgeIdentifyingCycleException()
        }

        return orderedEdges
    }

    override fun checkNoIdentifyingCycle(
        model: DataModel,
        fromNodeId: Long,
        toNodeId: Long,
        excludeEdgeId: Long?,
    ) {
        if (fromNodeId == toNodeId) {
            throw DataModelEdgeIdentifyingCycleException()
        }

        val outgoingIdentifyingByFromNodeId = model.edges.asSequence()
            .filter { it.isIdentifying && it.id != excludeEdgeId }
            .groupBy { it.fromNodeId }

        val visited = mutableSetOf<Long>()
        val queue = ArrayDeque<Long>()
        queue.addLast(toNodeId)

        while (queue.isNotEmpty()) {
            val current = queue.removeFirst()

            if (!visited.add(current)) {
                continue
            }
            if (current == fromNodeId) {
                throw DataModelEdgeIdentifyingCycleException()
            }

            outgoingIdentifyingByFromNodeId[current].orEmpty().forEach {
                queue.addLast(it.toNodeId)
            }
        }
    }

    override fun reconcileReferencedFields(
        model: DataModel,
        edges: List<DataModelEdge>,
        parentChanges: MutableMap<DataModelEdgeField, DataModelField>,
        previousParents: Map<DataModelField, DataModelField>,
    ): List<DataModelEdgeField> {
        if (edges.isEmpty()) {
            return emptyList()
        }

        val context = SynchronizationContext(model, previousParents, parentChanges)
        return edges.flatMap { reconcileReferencedFields(model, it, context) }
    }

    private fun reconcileReferencedFields(
        model: DataModel,
        edge: DataModelEdge,
        context: SynchronizationContext,
    ): List<DataModelEdgeField> {
        val primaryKeyFields = context.primaryKeyFields(edge.fromNodeId)

        val unmatchedFieldsByParent = edge.fields.associateBy {
            context.parentChanges[it]?.identity() ?: requireNotNull(it.storedParentFieldId)
        }.toMutableMap()

        val targetPositions = context.targetPositions(edge.toNodeId)
        var nextPosition = targetPositions.nextPosition()

        val newFields = primaryKeyFields.mapNotNull { (parent, source) ->
            val parentId = parent.identity()
            if (unmatchedFieldsByParent.remove(parentId) != null) {
                return@mapNotNull null
            }

            val inherited = unmatchedFieldsByParent.remove(context.previousParentIds[parentId])
            if (inherited != null) {
                context.parentChanges[inherited] = parent
                return@mapNotNull null
            }

            require(parent.nodeId == edge.fromNodeId && source.node.modelId == model.id)

            DataModelEdgeField(
                edge = edge,
                sourceNodeField = source,
                name = parent.name,
                position = nextPosition++,
            ).also { context.parentChanges[it] = parent }
        }

        val removedFields = unmatchedFieldsByParent.values.toSet()
        removedFields.forEach { context.parentChanges.remove(it) }
        edge.fields.removeAll(removedFields)
        edge.fields.addAll(newFields)

        if (context.containsEdge(edge)) {
            removedFields.forEach { targetPositions.remove(it.position) }
            newFields.forEach { targetPositions.add(it.position) }
        }

        if (edge.isIdentifying) {
            context.invalidatePrimaryKeyFields(edge.toNodeId)
        }

        return newFields
    }

    private fun DataModelField.identity(): Any = id ?: this

    override fun assignNewFieldNames(
        model: DataModel,
        edges: Collection<DataModelEdge>,
        newFields: List<DataModelEdgeField>,
        parentChanges: Map<DataModelEdgeField, DataModelField>,
    ) {
        if (newFields.isEmpty()) {
            return
        }

        val liveFields = edges.asSequence().flatMap { it.fields.asSequence() }.toSet()
        val remainingNewFields = newFields.filterTo(mutableSetOf()) { it in liveFields }
        val incomingEdgesByNodeId = (model.edges + edges).groupBy { it.toNodeId }
        val reservedNamesByNodeId = mutableMapOf<Long, MutableSet<String>>()

        for (field in remainingNewFields) {
            val reservedNames = reservedNamesByNodeId.getOrPut(field.nodeId) {
                val node = field.node
                val edgeFields = incomingEdgesByNodeId[field.nodeId].orEmpty().flatMap { it.fields }

                buildSet {
                    addAll(node.nodeFields)
                    addAll(node.unifiedFields)
                    addAll(edgeFields - remainingNewFields)
                }.mapTo(mutableSetOf()) { it.name.fieldNameKey() }
            }
            field.name = resolveUniqueFieldName(parentChanges.getValue(field).name, reservedNames)
            reservedNames.add(field.name.fieldNameKey())
        }
    }

    private fun resolveUniqueFieldName(baseName: String, reservedNames: Set<String>): String {
        if (baseName.fieldNameKey() !in reservedNames) {
            return baseName
        }

        var suffix = 2
        while (true) {
            val nameSuffix = "_$suffix"
            val candidate = baseName.take(MAX_FIELD_NAME_LENGTH - nameSuffix.length) + nameSuffix

            if (candidate.fieldNameKey() !in reservedNames) {
                return candidate
            }
            suffix++
        }
    }

    private fun getSourcePrimaryKeyFields(node: DataModelNode, incomingEdges: List<DataModelEdge>): List<SourcePrimaryKeyField> {
        val directPrimaryKeyFields = node.nodeFields
            .asSequence()
            .filter { it.isPrimaryKey }
            .map { SourcePrimaryKeyField(parent = it, source = it) }

        val identifyingEdgeFields = incomingEdges
            .asSequence()
            .filter { it.isIdentifying }
            .flatMap { it.fields }
            .map { SourcePrimaryKeyField(parent = it.unifiedField ?: it, source = it.sourceNodeField) }
            .distinctBy { it.parent.identity() }

        val insertOrder = node.fieldsAwaitingInsert().withIndex().associate { it.value to it.index }

        return (directPrimaryKeyFields + identifyingEdgeFields)
            .sortedWith(compareBy(
                { it.parent.position },
                { it.parent in insertOrder },
                { it.parent.id },
                { insertOrder[it.parent] },
            ))
            .toList()
    }

    private inner class SynchronizationContext(
        model: DataModel,
        previousParents: Map<DataModelField, DataModelField>,
        val parentChanges: MutableMap<DataModelEdgeField, DataModelField>,
    ) {
        val previousParentIds = previousParents.entries.associate { (current, previous) ->
            current.identity() to previous.identity()
        }

        private val nodesById = model.nodes.associateBy { it.id }
        private val indexedEdges = model.edges.toSet()
        private val incomingEdgesByNodeId = indexedEdges.groupBy { it.toNodeId }
        private val primaryKeyFieldsByNodeId = mutableMapOf<Long, List<SourcePrimaryKeyField>>()
        private val targetPositionsByNodeId = mutableMapOf<Long, TargetPositions>()

        private fun node(nodeId: Long): DataModelNode =
            nodesById[nodeId] ?: throw ResourceNotFoundException.withId("Node", nodeId)

        fun containsEdge(edge: DataModelEdge): Boolean = edge in indexedEdges

        fun primaryKeyFields(nodeId: Long): List<SourcePrimaryKeyField> =
            primaryKeyFieldsByNodeId.getOrPut(nodeId) {
                getSourcePrimaryKeyFields(node(nodeId), incomingEdgesByNodeId[nodeId].orEmpty())
            }

        fun invalidatePrimaryKeyFields(nodeId: Long) {
            primaryKeyFieldsByNodeId.remove(nodeId)
        }

        fun targetPositions(nodeId: Long): TargetPositions =
            targetPositionsByNodeId.getOrPut(nodeId) {
                TargetPositions().also { positions ->
                    node(nodeId).unifiedFields.forEach { positions.add(it.position) }
                    node(nodeId).nodeFields.forEach { positions.add(it.position) }
                    incomingEdgesByNodeId[nodeId].orEmpty().forEach { edge ->
                        edge.fields.forEach { positions.add(it.position) }
                    }
                }
            }
    }

    private class TargetPositions {
        private val positionCounts = TreeMap<Short, Int>()

        fun nextPosition(): Short = positionCounts.lastEntry()?.key?.plus(1)?.toShort() ?: 1

        fun add(position: Short) {
            positionCounts.merge(position, 1, Int::plus)
        }

        fun remove(position: Short) {
            positionCounts.computeIfPresent(position) { _, count -> (count - 1).takeIf { it > 0 } }
        }
    }

    private data class SourcePrimaryKeyField(val parent: DataModelField, val source: DataModelNodeField)

    private companion object {
        const val MAX_FIELD_NAME_LENGTH = 30
    }
}
