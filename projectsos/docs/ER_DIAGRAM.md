# BusSOS Database ER Diagram

```mermaid
erDiagram
    Organization ||--o{ User : employs
    Organization ||--o{ Bus : operates
    Organization ||--o{ Route : manages
    User ||--o| PassengerProfile : has
    User ||--o| DriverProfile : has
    User ||--o{ EmergencyContact : owns
    User ||--o{ Incident : reports
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : triggers
    Route ||--o{ RouteStop : contains
    Route ||--o{ Bus : serves
    Route ||--o{ Incident : occurs_on
    Bus ||--o{ BusAssignment : assigned_to
    DriverProfile ||--o{ BusAssignment : drives
    Bus ||--o{ Incident : involves
    Incident ||--o{ IncidentTimeline : logs
    Incident ||--o{ IncidentAttachment : attaches
    Incident ||--o{ IncidentAssignment : dispatched_to
    Incident ||--o{ OfflineSyncRecord : synced_via
```
