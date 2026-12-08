import io.ktor.server.application.*
import io.ktor.server.pebble.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.datetime.Clock
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn
import timetable.Timetabling

fun Application.configureTimetableRoutes() {

    val timetableService = Timetabling()

    routing {

        get("/timetable") {

            // /timetable?week=2026-12-14 shows the week containing that date.
            // A missing or invalid value falls back to the current week.
            val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
            val selectedDate = call.request.queryParameters["week"]
                ?.let { runCatching { LocalDate.parse(it) }.getOrNull() }
                ?: today

            val timetable = timetableService.createTimetable(
                selectedDate = selectedDate,
                sessions = sessionDatabase.getDataList(),
                modules = moduleDatabase.getDataList()
            )

            call.respond(PebbleContent("timetable.peb", mapOf("timetable" to timetable)))
        }
    }
}