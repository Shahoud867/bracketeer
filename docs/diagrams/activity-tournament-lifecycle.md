# Activity Diagram — Tournament Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Organizer creates tournament
    DRAFT --> REGISTRATION_OPEN: Organizer opens registration
    REGISTRATION_OPEN --> REGISTRATION_CLOSED: Organizer closes registration
    DRAFT --> REGISTRATION_CLOSED: (skip open registration,\norganizer adds participants manually)
    REGISTRATION_CLOSED --> IN_PROGRESS: Organizer generates bracket\n(requires >= 2 approved participants)
    IN_PROGRESS --> IN_PROGRESS: Score entered for a match\n(winner advances)
    IN_PROGRESS --> COMPLETED: Final match scored\n(champion determined / standings final)
    DRAFT --> CANCELLED: Organizer cancels
    REGISTRATION_OPEN --> CANCELLED: Organizer cancels
    REGISTRATION_CLOSED --> CANCELLED: Organizer cancels
    IN_PROGRESS --> CANCELLED: Organizer cancels
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## Participant registration sub-flow

```mermaid
flowchart TD
    A[Participant views tournament] --> B{Registration open?}
    B -- No --> C[Register button disabled]
    B -- Yes --> D{Tournament full?}
    D -- Yes --> C
    D -- No --> E{Requires approval?}
    E -- No --> F[Participant status = APPROVED]
    E -- Yes --> G[Participant status = PENDING]
    G --> H[Organizer approves/rejects\nin Manage → Participants]
    H -- Approve --> F
    H -- Reject --> I[Status = REJECTED]
    F --> J[Eligible for bracket generation]
```
