# Model sharing and edit lock - implementation plan

**Spec:** `docs/superpowers/specs/2026-12-28-model-sharing-and-edit-lock-design.md`

**Goal:** share models through projects and allow one editor per model at a time.

**Architecture:** access is resolved by path variable converters, the lock is checked in `DataModelLoader` next to the
existing row lock. In the UI one root service owns the lock and everything else reads its `canEdit` signal.

**Constraints:** no new dependencies, no proxy changes (only GET/POST/PUT/DELETE pass), new texts are
in both translations (the rest of modeling has no `sk_SK` texts yet), unit tests must not need a database.

## Review focus
- Late release of a reloaded page must not drop the lock of the new page load.
- Losing the lock with an invalid properties form must not leave the user trapped in that form.
- Losing the lock with a dialog open must not let the dialog save.
- Role changed to viewer while holding the lock: next refresh makes the user a viewer.
- Computer wakes from sleep: session ends at once instead of starting a new countdown.

## Tasks
- [x] **1. Sharing in the API** - `data_model.project_id`, `DataModelRole`, `DataModelService.getRole(modelId, userId)`,
      `EditableDataModel` / `AccessibleDataModel` path variables replacing `OwnedDataModel`, `owner`, `project` and `role`
      in `DataModelDto`. Tests: role resolution, converters, project change by non-owner.
- [x] **2. Lock in the API** - `modeling/lock`: `DataModelEditLock` entity, `DataModelEditLockService`
      (`acquire`, `renew`, `release`, `getStatus`, `requireHeld`), controller `/model/{id}/lock`, properties, `423`.
      Tests: every transition with a fixed clock, properties validation.
- [x] **3. Sharing in the UI** - project select in the properties form, real owner in the list.
- [x] **4. Lock in the UI** - `DataModelEditSessionService`, interceptor for the `X-Edit-Session` header and `423`,
      wiring in both model shells. Tests: acquire, refresh, loss, reconnect, reload, leaving, inactivity.
- [x] **5. View-only mode** - `readOnly` for the diagram, all editors, actions and navigation.
- [x] **6. Indicator and inactivity warning** - components, translations, README.
- [x] **7. End to end** - real API and database, two users in two browsers, short timings.
