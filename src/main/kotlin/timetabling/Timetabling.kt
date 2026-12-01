package timetable

import database.Module
import database.Session
import kotlinx.datetime.*

class Timetabling {

    private val startHour = 8
    private val endHour = 18

    private val pixelsPerMinute = 1

    fun createTimetable(
        selectedDate: LocalDate,
        sessions: List<Session>,
        modules: List<Module>
    ): WeeklyTimetable {

        // Find Monday of the selected week
        val daysSinceMonday =
            selectedDate.dayOfWeek.isoDayNumber - 1

        val monday = selectedDate.minus(
            DatePeriod(days = daysSinceMonday)
        )

        val moduleLookup = modules.associateBy { it.id }

        val days = (0..4).map { offset ->

            val date = monday.plus(
                DatePeriod(days = offset)
            )

            val daySessions = sessions
                .filter {
                    it.startTime.date == date
                }
                .mapNotNull { session ->

                    val module = moduleLookup[
                        session.moduleID
                    ] ?: return@mapNotNull null

                    val startMinutes =
                        session.startTime.hour * 60 +
                        session.startTime.minute

                    val endMinutes =
                        session.endTime.hour * 60 +
                        session.endTime.minute

                    val timetableStart = startHour * 60

                    val top =
                        (startMinutes - timetableStart) *
                        pixelsPerMinute

                    val height =
                        (endMinutes - startMinutes) *
                        pixelsPerMinute

                    TimetableSession(
                        session = session,
                        module = module,
                        top = top,
                        height = height
                    )
                }
                .sortedBy {
                    it.session.startTime
                }

            TimetableDay(
                name = date.dayOfWeek.name
                    .lowercase()
                    .replaceFirstChar { it.uppercase() },
                date = date,
                sessions = daySessions
            )
        }

        val hours = (startHour..endHour).map {
            "%02d:00".format(it)
        }

        return WeeklyTimetable(
            weekStart = monday,
            weekEnd = monday.plus(
                DatePeriod(days = 4)
            ),
            hours = hours,
            days = days
        )
    }
}
