import io.ktor.server.application.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.server.pebble.*
import kotlinx.datetime.Clock
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn
import timetable.Timetabling

fun Application.configureTimetableRoutes() {

    val timetableService = Timetabling()

    routing {

        get("/timetable") {

            val sessions =
                sessionDatabase.getDataList()

            val modules =
                moduleDatabase.getDataList()

            val today = Clock.System.todayIn(
                TimeZone.currentSystemDefault()
            )

            val timetable =
                timetableService.createTimetable(
                    selectedDate = today,
                    sessions = sessions,
                    modules = modules
                )

            call.respond(
                PebbleContent(
                    "timetable.peb",
                    mapOf(
                        "timetable" to timetable
                    )
                )
            )
        }
    }
}
