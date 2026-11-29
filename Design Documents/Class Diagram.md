```mermaid
classDiagram
    HasID <|.. Session : implements
    HasID <|.. Module : implements
    Database --> Session
    Database --> Module
    Session --> Module : moduleID
    
    class HasID {
        <<interface>>
        + Uuid id>>
    }

    class Database {
        - String filePath
        - List<Type> data
        - String filePath
        - load()
        + save()
        + add(item: Type)
        + getItem(id: Uuid)
        + remove(id: Uuid)
        + getDataList()
        
        
    }

    class Session {
        + Uuid id
        + String name
        + LocalDateTime startTime
        + LocalDateTime endTime
        + String lecturerName
        + String room
        + bool mandatory
        + String type
        + Uuid moduleID
    }

    class Module {
        + Uuid id
        + String name
    }
```
