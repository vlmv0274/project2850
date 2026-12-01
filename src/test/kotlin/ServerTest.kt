import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.http.HttpStatusCode
import io.ktor.server.testing.testApplication
import kotlin.test.*

class ServerTest {

    @Test
    fun `homepage loads`() = testApplication {
        configure()
        assertEquals(HttpStatusCode.OK, client.get("/static/pebble-index.html").status)
    }

    @Test
    fun `timetable loads`() = testApplication {
        configure()
        val response = client.get("/timetable")
        assertEquals(HttpStatusCode.OK, response.status)
        assertContains(response.bodyAsText(), "My Timetable")
    }
}