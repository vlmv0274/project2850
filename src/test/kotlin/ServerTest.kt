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

    @Test
    fun `timetable shows the week containing the requested date`() = testApplication {
        configure()
        val body = client.get("/timetable?week=2026-12-16").bodyAsText()
        assertContains(body, "data-week-start=\"2026-12-14\"")
    }

    @Test
    fun `timetable ignores a bad week value`() = testApplication {
        configure()
        assertEquals(HttpStatusCode.OK, client.get("/timetable?week=not-a-date").status)
    }

    @Test
    fun `timetable lists sessions from the data file`() = testApplication {
        configure()
        val body = client.get("/timetable?week=2026-12-07").bodyAsText()
        assertContains(body, "Shading and lighting")
    }
}