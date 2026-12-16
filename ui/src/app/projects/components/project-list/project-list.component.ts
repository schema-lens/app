import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContentCardComponent } from '../../../shared/components/content-card/content-card.component';
import { MatAnchor } from '@angular/material/button';
import { ProjectListTableComponent } from '../project-list-table/project-list-table.component';
import { Project } from '../../models/project.model';
import { Router, RouterLink } from '@angular/router';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { IconEmphasisDirective } from '../../../shared/directives/icon-emphasis.directive';
import { ProjectService } from '../../services/project.service';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import { RoleService } from '../../../core/auth/role.service';
import { SystemSettingsService } from '../../../core/settings/system-settings.service';
import { ProjectCollaborationRole } from '../../models/project-collaboration-role.model';

@Component({
  selector: 'app-project-list',
  templateUrl: './project-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ContentCardComponent,
    ProjectListTableComponent,
    MatIcon,
    MatTooltip,
    AlertComponent,
    TranslatePipe,
    IconEmphasisDirective,
    MatAnchor,
    RouterLink,
    LayoutHeaderAndContentComponent,
  ],
})
export class ProjectListComponent {
  projects = inject(ProjectService).projects;
  private router = inject(Router);
  private settings = inject(SystemSettingsService).settings;
  private isAdmin = inject(RoleService).hasAdminRole;

  readonly limitReached = computed(() => {
    const limit = this.settings().maxProjectsPerUser;

    return limit !== null
      && !this.isAdmin()
      && this.projects().filter(project => project.currentUserRole === ProjectCollaborationRole.OWNER).length >= limit;
  });

  async openProject(project: Project): Promise<void> {
    await this.router.navigate(['/project', project.id]);
  }
}
