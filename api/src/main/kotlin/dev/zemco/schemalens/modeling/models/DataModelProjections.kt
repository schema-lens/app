package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.projects.collaborators.ProjectCollaborationRole
import java.util.UUID

// does not contain the entity on purpose, loading it before it is locked would leave its stale state in the session
data class DataModelAccessInfo(
    val ownerId: Long,
    val projectOwnerId: Long?,
    val collaborationRole: ProjectCollaborationRole?,
)

data class DataModelListEntry(
    val id: Long,
    val name: String,
    val oracleEnabled: Boolean,
    val ownerId: Long,
    val ownerUsername: String,
    val projectUuid: UUID?,
    val projectName: String?,
    val projectOwnerId: Long?,
    val collaborationRole: ProjectCollaborationRole?,
)
