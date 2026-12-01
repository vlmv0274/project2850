package checkin

import database.Database
import database.HasID
import database.Session
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import java.io.IOException
import java.time.Instant
import kotlin.uuid.ExperimentalUuidApi
import kotlin.uuid.Uuid

@OptIn(ExperimentalUuidApi::class)
@Serializable
data class CheckIn(
    override val id: Uuid,
    val studentId: String,
    val sessionId: Uuid,
    val checkedInAt: String
) : HasID

@OptIn(ExperimentalUuidApi::class)
fun Application.configureCheckInRoutes(sessionDatabase: Database<Session>) {
    val checkInDatabase = Database("checkins.jsonl", CheckIn.serializer())

    routing {
        get("/api/check-in") {
            call.respondText("Check-in service is running.")
        }

        post("/api/check-in") {
            val form = call.receiveParameters()
            val studentId = form["studentId"].orEmpty().trim()
            val sessionId = try {
                Uuid.parse(form["sessionId"].orEmpty().trim())
            } catch (_: IllegalArgumentException) {
                null
            }

            if (studentId.isBlank() || studentId.length > 64 || sessionId == null) {
                call.respondText("Enter a student ID and a valid session UUID.",
                    status = HttpStatusCode.BadRequest)
                return@post
            }

            if (sessionDatabase.getItem(sessionId) == null) {
                call.respondText("Session not found.", status = HttpStatusCode.NotFound)
                return@post
            }

            // Keep duplicate detection and saving together for this database instance.
            val status = withContext(Dispatchers.IO) {
                synchronized(checkInDatabase) {
                    val duplicate = checkInDatabase.getDataList().any {
                        it.studentId == studentId && it.sessionId == sessionId
                    }
                    if (duplicate) {
                        HttpStatusCode.Conflict
                    } else {
                        val record = CheckIn(Uuid.random(), studentId, sessionId, Instant.now().toString())
                        checkInDatabase.add(record)
                        try {
                            checkInDatabase.save()
                            HttpStatusCode.Created
                        } catch (_: IOException) {
                            checkInDatabase.remove(record.id)
                            HttpStatusCode.InternalServerError
                        }
                    }
                }
            }

            val message = when (status) {
                HttpStatusCode.Created -> "Check-in recorded successfully."
                HttpStatusCode.Conflict -> "Already checked in for this session."
                else -> "Unable to save check-in."
            }
            call.respondText(message, status = status)
        }
    }
}

