import database.Database
import database.Module
import database.Session

val moduleDatabase = Database("data/modules.jsonl", Module.serializer())
val sessionDatabase = Database("data/sessions.jsonl", Session.serializer())