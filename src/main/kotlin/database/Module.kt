package database

import kotlin.uuid.Uuid
import kotlinx.serialization.Serializable

@Serializable
data class Module(
    override val id: Uuid,
    var name: String,
): HasID