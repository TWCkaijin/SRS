# SRS Web interface design

Updated: 2026-11-16

SRS is a Traditional Chinese research host management console, implemented with
React 19, TypeScript and Vite, served by FastAPI. Apple HIG informs hierarchy,
legibility, materials, focus and feedback; semantic HTML and browser conventions
remain authoritative. No Apple-native framework is used.

## Navigation and monitoring

- The default landing page is the overview Dashboard. Main destinations are
  overview, history and alerts, Linux accounts, live host monitoring, Slurm setup,
  and scheduled monitoring. Existing hash routes remain valid.
- Opening overview/history never starts remote monitoring. Explicitly started
  monitoring continues when navigating within the signed-in app. Stop, logout,
  page exit or lease expiry ends it. There is no unattended monitoring promise.
- Cached data always has timestamps. Overview labels readings older than 60
  seconds as old records; no inventory GPU count is substituted for live capacity.
- The host summary keeps identity, connection status and CPU/RAM at left,
  the GPU list in the middle, and host actions at right. The status slot next to
  identity shows Ping during active observation, the last observation time when
  stopped, or an empty label before the first reading. Narrow cards move the GPU
  list below the identity and actions. The header reserves the same slot for
  connection states; while awaiting the first reading it shows a short
  Pending status and a Ping placeholder.
- All GPUs remain available in the collapsed summary. Lists with more than two
  rows use a compact native vertical scroll region with a count, a visible hint,
  and keyboard focus. The viewport follows the measured height of the first two
  GPU rows so a third row does not appear clipped in the resting view. Successful observations take precedence over inventory.
- Expanded host cards stack full-width sections at every viewport width, in
  this order: hardware, storage, network and GPU processes. Additional network
  interfaces, inventory, GPU processes and SSH identity have separate
  disclosures. GPU summary rows label sampled compute utilization separately
  from VRAM used.
- The dashboard GPU finder sorts and filters by reported free VRAM (total minus
  used), with an 8 GiB default threshold. Each result shows the observation time.
  Only complete measurements less than 60 seconds old count as current. Older
  measurements are shown in a separate optional list and never count as current.
- Login sessions (`who`) appear below the searchable host directory in Account Management, refreshed every
  30 seconds from the existing monitor state only. Unmonitored, expired, failed or
  stale readings never appear as current login counts. Counts deduplicate usernames.
  NVIDIA compute processes remain next to host telemetry. Missing, unsupported and empty results have different messages.
- History retains seven days of approximately 30-second samples, plus alert
  transitions. Charts expose a table and distinct solid/dashed series; missing
  periods are not plotted as continuous observations.
- Alerts are local records. Operators with monitoring permission can mark an
  alert as handled from the dashboard or history. The record and actor remain in
  history, distinct from automatic recovery. Later observations can raise a new
  alert if the condition persists. Missing telemetry cannot confirm recovery.

## Account administration

- Linux account listings show UID >= 1000 except UID 65534 (nobody); system
  accounts are hidden from the management view. Existing SSH-account and server
  mutation protections still apply. The full backend inventory remains available
  for plan precondition and name-conflict checks.
  Website identity/session records remain separate: the existing environment-based
  website administrator authentication model is unchanged.
- Batch account creation checks all selected, trusted Linux hosts before saving
  per-host reviewed plans. A shared free UID/GID and a new private group keep
  the training account consistent for Slurm. A supplied UID/GID supports adding
  nodes later. Hosts are executed in order with one account password and
  optional per-host sudo credentials. Results are shown by host; a failure
  stops undispatched steps and leaves completed changes intact.
- Single-host accounts show primary, supplementary and administrative groups.
  Separate reviewed operations change an existing local supplementary group or
  the host's local sudo/wheel membership. Actual sudo policy remains defined by
  each host; group updates affect new sessions. The primary group, GID 0, system
  accounts and the registered SSH account remain protected.
- Account listing is read-only. New, edit, password reset, password lock/unlock and
  deletion flow through a review panel inside the account modal.
- Review shows host, target, argv, full runner/preconditions, impact, failure policy,
  ten-minute expiry and content hash. Typed username and a review checkbox are
  required before execution. Destructive approval uses danger styling.
- Secrets are entered only at execution and cleared afterwards. Plan storage and
  audit events exclude them. SSH identity changes invalidate the plan. A plan is
  single-use, including an unconfirmed/partial execution.
- Deletion preserves the home directory and refuses an account with running
  processes. Password locking does not revoke SSH keys or terminate sessions.

## Presentation and accessibility

- Reuse the existing Apple-inspired semantic tokens, theme preference and web
  controls. Overview places host usage and open alerts side by side where space permits,
  following four summary metrics. Work records and website activity are available
  in a secondary disclosure. Tables remain horizontally scrollable
  inside their containers on narrow viewports. History groups its chart legend
  and sample count, and operational pages use short titles and focused actions.
- Dialogs render at the document root to avoid transformed ancestors constraining
  the overlay. Existing focus trap, Escape handling and focus restoration remain.
- Respect reduced motion, contrast and transparency preferences; keep visible
  keyboard focus and explicit text for status. No platform-only dimensions or APIs.

## Validation

See `docs/OBSERVABILITY_ACCOUNTS_VERIFICATION.md` for the exact testing boundary,
commands, screenshots and remaining physical-host validation.

## Installed design guidance

- Full project-local `apple-hig` skill from `daft2/apple-hig-skill`, installed with
  the guide's skills CLI; source tracking lives in `skills-lock.json`.
- `AGENTS.md` applies the guidance to this React web app. Skill summaries are
  third-party guidance, not Apple requirements or browser standards.
- November 16 refresh: quieter solid content surfaces, restrained shadows,
  consistent headings and larger supporting text, grouped form/table styling,
  neutral navigation selection and color reserved for actions and status.
- Existing appearance preference is preserved as a product decision. Translucency
  is confined to chrome with opaque fallback; reduced-motion and contrast rules
  remain. No native APIs, point sizes or Apple font assets are introduced.

- Terminal uses an unpadded inner fit container and a padded outer frame, including
  28px below the terminal viewport to keep the prompt fully visible.

- Active monitored host headers show server-to-host ICMP Ping round-trip ms between
  identity and status. Stopped/unselected hosts hide it. One echo per sampling
  cycle runs alongside SSH with a 2s timeout; it never runs during profile-only
  inventory. Unavailable Ping and no-response states are separate from SSH status.
  Readings older than 30s are labeled expired.

- Ping header includes a 30-sample in-memory sparkline and current ms label.
  Samples deduplicate by timestamp, use elapsed-time spacing, and break on failed
  samples or gaps over 30s. Stopping or a new monitoring generation resets it.
  The local vertical scale is exposed in the accessible label and tooltip.
  The narrowest summary columns show the Ping label without the graph.

- 主機監控與播放模式僅在 SSH 連線失敗或中斷時顯示「離線」。GPU 讀取失敗獨立提示，
  保留「已連線」與其他有效讀數。未監控、資料逾時及觀測失敗各自標示。

- Horizontal host rows use Apple HIG grouping and progressive disclosure adapted
  to semantic web buttons with aria-expanded/aria-controls; primary host actions
  remain visible without opening the details.

- 主機監控的播放模式依可用寬高與主機總數排列單頁網格，包含未勾選及停用的主機。
  主機名稱置左上、連線狀態置右上。CPU 與 RAM 並列即時百分比及本次播放最高值，
  每張 GPU 都以 0–100% 的獨立直柱呈現，超過八張自動換排，不收合。
  進出播放模式不改變監控選取。瀏覽器無法全螢幕時使用整個視窗。
