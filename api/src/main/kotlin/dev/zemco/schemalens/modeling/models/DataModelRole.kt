package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.projects.collaborators.ProjectCollaborationRole

enum class DataModelRole(val canEdit: Boolean) {
    OWNER(true),
    EDITOR(true),
    VIEWER(false);

    companion object {
        fun resolve(
            userId: Long,
            modelOwnerId: Long,
            projectOwnerId: Long?,
            collaborationRole: ProjectCollaborationRole?,
        ): DataModelRole? = when {
            modelOwnerId == userId -> OWNER
            projectOwnerId == userId -> EDITOR
            collaborationRole == null -> null
            collaborationRole <= ProjectCollaborationRole.CONTRIBUTOR -> EDITOR
            else -> VIEWER
        }
    }
}
