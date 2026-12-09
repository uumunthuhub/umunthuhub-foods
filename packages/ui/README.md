# `@umunthuhub/ui` — Umunthuhub Foods UI Kit

Shared React (`19.x`) + Tailwind CSS (`4.x`) component library used across Umunthuhub Foods web applications (`apps/customer` and `apps/admin`).

## Components

| Component | Exported Props | Purpose |
| :--- | :--- | :--- |
| `Button` | `ButtonProps` | Primary (`#ab3500` -> `#8a2a00`), secondary (`#24619d`), outline, and ghost action buttons (`sm`, `md`, `lg`, `fullWidth`) |
| `Badge` | `BadgeProps` | Status and category pills (`primary`, `success`, `warning`, `error`, `info`, `neutral`; `sm`, `md`) |
| `Modal` | `ModalProps` | Accessible dialog with `Escape` key handling, backdrop click, `light`/`dark`/`warm` themes, and `sm`–`2xl` widths |
| `ScrollableContainer` | — | Horizontal scroll container with left/right arrow controls, fade gradients, and `ResizeObserver` updates |

## Usage

```tsx
import { Button, Badge, Modal, ScrollableContainer } from '@umunthuhub/ui';
```

## Type Check

```bash
./node_modules/.bin/tsc -p packages/ui/tsconfig.json --noEmit
```

## License

Licensed under the repository's commercial terms. See [LICENSE](../../LICENSE).

