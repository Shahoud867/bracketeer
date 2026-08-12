# Use Case Diagram

Directly descended from the original SRS's use-case diagram (Chapter 3 of the source PDF),
extended with the Public Visitor and Admin actors justified in
[BLUEPRINT.md](../../BLUEPRINT.md) §4.

```mermaid
graph LR
    Visitor((Public Visitor))
    Participant((Participant))
    Organizer((Organizer))
    Admin((Admin))

    subgraph Bracketeer
        Register[Register / Login]
        Browse[Browse & search tournaments]
        ViewBracket[View bracket / standings]
        SelfReg[Register for a tournament]
        Predict[Make prediction]
        ViewNotif[View notifications]
        CreateT[Create tournament]
        ManageParticipants[Manage participants]
        GenBracket[Generate bracket]
        EnterScore[Enter match score]
        Announce[Post announcement]
        Moderate[Moderate users/tournaments]
    end

    Visitor --> Browse
    Visitor --> ViewBracket

    Participant --> Register
    Participant --> Browse
    Participant --> ViewBracket
    Participant --> SelfReg
    Participant --> Predict
    Participant --> ViewNotif

    Organizer --> Participant
    Organizer --> CreateT
    Organizer --> ManageParticipants
    Organizer --> GenBracket
    Organizer --> EnterScore
    Organizer --> Announce

    Admin --> Organizer
    Admin --> Moderate
```

`Organizer --> Participant` and `Admin --> Organizer` denote role inheritance, matching the
original diagram's "Organizer inherits User" relationship.
