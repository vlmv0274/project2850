package database

import kotlin.io.path.Path
import kotlin.io.path.exists
import kotlin.io.path.forEachLine
import kotlin.io.path.createFile
import kotlin.io.path.writer

import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json

import kotlin.uuid.Uuid

interface HasID {
    val id: Uuid
}

/*
 * Stores and manages serialized data classes that must have id: Uuid
 *
 * Entries should be changed by fetching them and directly e.g.
 *      s = db.fetch(id)
 *      s.attr = newAttr
 */
class Database<Type: HasID>(private val filePath: String, private val dataClassSerializer: KSerializer<Type>) {
    private val path = Path(filePath)
    private var data = mutableListOf<Type>()
    private val json = Json{prettyPrint=false} // needed for serialisation and correct file writing

    init {
        if (!path.exists()) {
            path.createFile()
        }
        load()
    }

    private fun load() {
        path.forEachLine{
            if (it.isNotBlank()) {
                data.add(
                    json.decodeFromString(dataClassSerializer, it)
                )
            }
        }
    }

    fun save() {
        path.writer().use {
            for (item in data) {
                it.write(
                    json.encodeToString(dataClassSerializer, item)
                )
                it.write("\n")
            }
        }
    }

    fun getItem(id: Uuid): Type? {
        for (item in data) {
            if (item.id == id) {
                return item
            }
        }
        return null
    }

    fun add(item: Type) = data.add(item)

    fun getDataList(): List<Type> = data

    fun remove(id: Uuid) {
        for (i in data.indices) {
            if (data[i].id == id) {
                data.removeAt(i)
                return
            }
        }
    }

}