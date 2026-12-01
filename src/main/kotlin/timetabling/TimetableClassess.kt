package timetable

import database.Module
import database.Session
import kotlinx.datetime.LocalDate

data class TimetableSession(
    val session: Session,
    val module: Module,
    val top: Int,
    val height: Int
)

data class TimetableDay(
    val name: String,
    val date: LocalDate,
    val sessions: List<TimetableSession>
)

data class WeeklyTimetable(
    val weekStart: LocalDate,
    val weekEnd: LocalDate,
    val hours: List<String>,
    val days: List<TimetableDay>
)
