package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.projects.Project

interface DataModelImportService {
    fun getRelatedTables(project: Project, dto: DataModelImportTablesInputDto): List<DataModelImportTableDto>
    fun previewImport(project: Project, dto: DataModelImportTablesInputDto): DataModelImportPreviewDto
    fun importModel(project: Project, dto: DataModelImportInputDto, user: User): DataModelImportResultDto
}
