import type { PreferenceStoragePort } from "$/managers/ports/platform";
import type { ClosedProjectEntry } from "$/managers/workspace/workspace-recovery";
import type { RecentImageItem } from "@xprite/editor-core/session";

const RECENT_FILES_CATALOG_KEY = "xse.workspace.recent-files-catalog.v1";

interface RecentFilesCatalogState {
  identityRecentIds: Record<string, string>;
  dismissedProjectIds: string[];
  pinnedRecentIds: string[];
  cachedEntries?: RecentFileEntry[];
}

export interface RecentFileEntry {
  id: string;
  name: string;
  width: number;
  height: number;
  pinned?: boolean;
}

/** Resolves storage identities and presents every saved source through one recent-files view. */
export class RecentFilesCatalog {
  private readonly identityRecentIds = new Map<string, string>();
  private readonly dismissedProjectIds = new Set<string>();
  private readonly pinnedRecentIds: string[] = [];
  private cachedEntries: RecentFileEntry[] = [];
  private cachedSnapshotSaved = false;

  constructor(private readonly storage: PreferenceStoragePort) {
    try {
      const saved = storage.readJson(
        RECENT_FILES_CATALOG_KEY,
      ) as Partial<RecentFilesCatalogState> | null;
      if (saved?.identityRecentIds && typeof saved.identityRecentIds === "object") {
        for (const [identity, recentId] of Object.entries(saved.identityRecentIds))
          if (identity && typeof recentId === "string" && recentId)
            this.identityRecentIds.set(identity, recentId);
      }
      if (Array.isArray(saved?.dismissedProjectIds))
        for (const projectId of saved.dismissedProjectIds)
          if (typeof projectId === "string" && projectId) this.dismissedProjectIds.add(projectId);
      if (Array.isArray(saved?.pinnedRecentIds))
        for (const recentId of saved.pinnedRecentIds)
          if (typeof recentId === "string" && recentId && !this.pinnedRecentIds.includes(recentId))
            this.pinnedRecentIds.push(recentId);
      if (Array.isArray(saved?.cachedEntries)) {
        this.cachedSnapshotSaved = true;
        for (const entry of saved.cachedEntries) {
          if (
            entry &&
            typeof entry.id === "string" &&
            entry.id &&
            typeof entry.name === "string" &&
            entry.name &&
            typeof entry.width === "number" &&
            typeof entry.height === "number"
          ) {
            this.cachedEntries.push({
              id: entry.id,
              name: entry.name,
              width: entry.width,
              height: entry.height,
            });
          }
        }
      }
    } catch {
      // Recents remain usable in memory if preference storage is unavailable.
    }
  }

  hasCachedSnapshot(): boolean {
    return this.cachedSnapshotSaved;
  }

  getCachedEntries(): readonly RecentFileEntry[] {
    return this.cachedEntries.filter((entry) => {
      if (entry.id.startsWith("local-project:"))
        return !this.dismissedProjectIds.has(entry.id.slice("local-project:".length));
      return true;
    });
  }

  setCachedEntries(entries: readonly RecentFileEntry[]) {
    const normalized = entries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      width: entry.width,
      height: entry.height,
    }));
    if (
      this.cachedSnapshotSaved &&
      normalized.length === this.cachedEntries.length &&
      normalized.every(
        (entry, index) =>
          entry.id === this.cachedEntries[index]?.id &&
          entry.name === this.cachedEntries[index]?.name &&
          entry.width === this.cachedEntries[index]?.width &&
          entry.height === this.cachedEntries[index]?.height,
      )
    )
      return;
    this.cachedSnapshotSaved = true;
    this.cachedEntries = normalized;
    this.persist();
  }

  recentIdForProject(projectId: string): string | null {
    return this.resolveIdentity(projectId);
  }

  projectIdForRecent(recentId: string): string | null {
    if (!recentId) return null;
    for (const [projectId, linkedRecentId] of this.identityRecentIds) {
      if (linkedRecentId === recentId && !this.dismissedProjectIds.has(projectId)) return projectId;
    }
    return null;
  }

  resolveIdentity(identity: string): string | null {
    return this.identityRecentIds.get(identity) ?? null;
  }

  isProjectDismissed(projectId: string): boolean {
    return this.dismissedProjectIds.has(projectId);
  }

  linkIdentity(identity: string, recentId: string) {
    if (!identity || !recentId) return;
    this.identityRecentIds.set(identity, recentId);
    this.persist();
  }

  linkProject(projectId: string | null, recentId: string | null) {
    if (!projectId || !recentId) return;
    this.identityRecentIds.set(projectId, recentId);
    this.dismissedProjectIds.delete(projectId);
    const projectRecentId = `local-project:${projectId}`;
    const pinnedProjectIndex = this.pinnedRecentIds.indexOf(projectRecentId);
    if (pinnedProjectIndex >= 0 && recentId !== projectRecentId) {
      const pinnedRecentIndex = this.pinnedRecentIds.indexOf(recentId);
      if (pinnedRecentIndex >= 0) this.pinnedRecentIds.splice(pinnedProjectIndex, 1);
      else this.pinnedRecentIds[pinnedProjectIndex] = recentId;
    }
    this.persist();
  }

  dismissProjects(projectIds: readonly string[]) {
    const dismissed = new Set<string>();
    for (const projectId of projectIds) {
      if (!projectId) continue;
      this.dismissedProjectIds.add(projectId);
      dismissed.add(`local-project:${projectId}`);
      const linked = this.identityRecentIds.get(projectId);
      if (linked) dismissed.add(linked);
    }
    if (dismissed.size)
      this.cachedEntries = this.cachedEntries.filter((entry) => !dismissed.has(entry.id));
    this.persist();
  }

  setPinned(recentId: string, pinned: boolean): boolean {
    if (!recentId) return false;
    const index = this.pinnedRecentIds.indexOf(recentId);
    if (pinned) {
      if (index >= 0) return false;
      this.pinnedRecentIds.push(recentId);
    } else {
      if (index < 0) return false;
      this.pinnedRecentIds.splice(index, 1);
    }
    this.persist();
    return true;
  }

  clearPinned() {
    if (this.pinnedRecentIds.length === 0) return;
    this.pinnedRecentIds.length = 0;
    this.persist();
  }

  forgetBrowserCopy(recentIds: readonly string[], projectIds: readonly string[]) {
    const removedRecents = new Set(recentIds);
    const removedProjects = new Set(projectIds);
    for (const [identity, recentId] of this.identityRecentIds)
      if (removedProjects.has(identity) || removedRecents.has(recentId))
        this.identityRecentIds.delete(identity);
    for (const projectId of projectIds) {
      this.dismissedProjectIds.add(projectId);
      removedRecents.add(`local-project:${projectId}`);
    }
    for (let index = this.pinnedRecentIds.length - 1; index >= 0; index--)
      if (removedRecents.has(this.pinnedRecentIds[index])) this.pinnedRecentIds.splice(index, 1);
    this.cachedEntries = this.cachedEntries.filter((entry) => !removedRecents.has(entry.id));
    this.persist();
  }

  list(
    imageRecents: readonly RecentImageItem[],
    projects: readonly ClosedProjectEntry[],
    limit: number,
    fallbackEntries: readonly RecentFileEntry[] = [],
  ): RecentFileEntry[] {
    const recentIds = new Set(imageRecents.map((item) => item.id));
    const browserProjects = projects
      .filter((project) => !this.dismissedProjectIds.has(project.id))
      .filter((project) => !recentIds.has(this.recentIdForProject(project.id) ?? project.id))
      .map((project) => ({
        id: `local-project:${project.id}`,
        name: project.name,
        width: project.width,
        height: project.height,
      }));
    const liveIds = new Set<string>(recentIds);
    for (const project of projects) {
      liveIds.add(`local-project:${project.id}`);
      const linked = this.recentIdForProject(project.id);
      if (linked) liveIds.add(linked);
    }
    const extraFallback = fallbackEntries.filter((entry) => {
      if (liveIds.has(entry.id)) return false;
      if (entry.id.startsWith("local-project:")) {
        const projectId = entry.id.slice("local-project:".length);
        if (this.dismissedProjectIds.has(projectId)) return false;
        const linked = this.recentIdForProject(projectId);
        if (linked && liveIds.has(linked)) return false;
      }
      return true;
    });
    const pinnedOrder = new Map(
      this.pinnedRecentIds.map((id, index): [string, number] => [id, index]),
    );
    return [...imageRecents, ...browserProjects, ...extraFallback]
      .map((entry) => ({ ...entry, pinned: pinnedOrder.has(entry.id) }))
      .sort((left, right) => {
        const leftOrder = pinnedOrder.get(left.id);
        const rightOrder = pinnedOrder.get(right.id);
        if (leftOrder !== undefined && rightOrder !== undefined) return leftOrder - rightOrder;
        if (leftOrder !== undefined) return -1;
        if (rightOrder !== undefined) return 1;
        return 0;
      })
      .slice(0, Math.max(0, limit));
  }

  private persist() {
    try {
      this.storage.writeJson(RECENT_FILES_CATALOG_KEY, {
        identityRecentIds: Object.fromEntries(this.identityRecentIds),
        dismissedProjectIds: [...this.dismissedProjectIds],
        pinnedRecentIds: [...this.pinnedRecentIds],
        ...(this.cachedSnapshotSaved ? { cachedEntries: this.cachedEntries } : {}),
      } satisfies RecentFilesCatalogState);
    } catch {
      // Keep the current catalog useful even when preferences cannot be persisted.
    }
  }
}
