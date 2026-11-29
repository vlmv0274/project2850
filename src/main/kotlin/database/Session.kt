package database

import kotlin.uuid.Uuid
import kotlinx.datetime.LocalDateTime
import kotlinx.serialization.Serializable

@Serializable
data class Session(
    override val id: Uuid,
    var name: String,
    var startTime: LocalDateTime,
    var endTime: LocalDateTime,
    var lecturerName: String,
    var room: String,
    var mandatory: Boolean,
    var type: String,
    var moduleID: Uuid,
): HasID