# Model sharing and edit lock

## Why
Several people should be able to work with the same data model without overwriting each other. The first person to
open a model edits it, everybody else only views it and sees who is editing and where.

## Goals
- Share a model with the collaborators of a project.
- One editor per model at a time, enforced by the server.
- Always show whether you are editing or viewing, and who is editing which page.
- Never leave a model locked by somebody who left, closed the window, lost connection or went idle.

Non-goals: live co-editing, live updates for viewers, handing the lock over, queues for the lock, sharing a model with
people outside a project.

## Approaches considered
- **Lock per diagram** - lets people edit two diagrams of one model, but diagrams share tables. Rejected.
- **Lock on diagrams sharing a table** - a key change also changes related tables in other diagrams, and a table can be
  added to a diagram mid-edit, so the locked set keeps changing. Rejected.
- **Lock per model (chosen)** - unrelated diagrams of one model cannot be edited at the same time, but it is safe.
- Transport: WebSockets would need proxy changes; periodic HTTP requests work with the existing proxy. Chosen.

## Sharing
- A model has an optional project, set by the model owner on the Properties page (or on creation). The owner needs at
  least the contributor role in the project.

| Who | Access |
|---|---|
| Model owner | `OWNER` - everything, including deleting the model and changing its project |
| Project owner, manager, admin, contributor | `EDITOR` - can edit while holding the lock |
| Project viewer | `VIEWER` - never takes the lock |
| Anybody else | model does not exist (404) |

- Deleting the project makes the model private again. Removing the model owner from the project does the same.
- The model list contains shared models with their real owner.

## Lock
- One row per model: user, session id (random per page load), location, expiry.
- Every change of a model happens under the existing row lock on the model. The lock check runs at that same point, so
  no write path can skip it. A write without the lock is answered with `423 Locked`.
- Opening a model or one of its diagrams tries to take the lock. Moving between its pages (diagram, table, relationship,
  data type, properties) keeps it, leaving them releases it.
- Closing or reloading the window releases it. A reload takes it over from its own previous page load.
- A lock past its expiry can be taken by anybody. Until somebody takes it, its holder may continue, which is how a
  short loss of connection is survived with unsaved changes intact.
- The model is loaded again whenever it is opened, so nobody edits an outdated copy.
- Another window of the same user is view-only.

## Inactivity
No mouse, keyboard, wheel or touch input for the inactivity timeout opens a warning with a countdown and a
**Keep editing** button. Only the dialog continues the session, not a bumped mouse. At zero the diagram layout is
saved, the lock released, and the user becomes a viewer. Unsaved text in forms is lost.

## Indicator
Shown on diagrams and on all other model pages: `Editing`, `Connection lost, reconnecting`, or `Viewing only` with who
is editing which diagram / table / relationship / data type / properties, `your project role is Viewer`, or a
`Reload to edit` button once nobody is editing.

## Configuration
`application.properties`, prefix `data-model.edit-lock`; the server sends the values to the browser.

| Property | Default | |
|---|---|---|
| `refresh-interval` | 30s | how often the editor refreshes the lock |
| `timeout` | 2m | lock expires after this long without a refresh; browsers slow background tabs down to one timer a minute, so keep it above that |
| `viewer-refresh-interval` | 30s | how often viewers check who is editing |
| `inactivity-timeout` | 10m | time without input before the warning |
| `inactivity-warning` | 60s | length of the countdown |

The application refuses to start when a value is not positive or `timeout` is not longer than `refresh-interval`.
