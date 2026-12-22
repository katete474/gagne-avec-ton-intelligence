package cd.albertka.videos

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.signInAnonymously
import io.github.jan.supabase.functions.Functions
import io.github.jan.supabase.functions.functions
import io.ktor.client.call.body
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

private const val PROJECT_URL = "https://gvuvtsbnxoqmbvjpfrjo.supabase.co"
private const val PUBLISHABLE_KEY = "sb_publishable_D7LXRc7ILYmo3U1bxn74cg_51L0qcG8"
private const val VIDEO_BUCKET_URL = "$PROJECT_URL/storage/v1/object/public/albertka-videos/"

private val supabase = createSupabaseClient(
    supabaseUrl = PROJECT_URL,
    supabaseKey = PUBLISHABLE_KEY
) {
    install(Auth)
    install(Functions)
}

@Serializable
data class FeedResponse(val ok: Boolean = false, val videos: List<VideoItem> = emptyList(), val error: String? = null)

@Serializable
data class VideoItem(
    val id: String,
    val titre: String? = null,
    val description: String? = null,
    val fichier_path: String,
    val vues: Int? = 0,
    val nom_createur: String? = null,
    val createur_id: String? = null,
    val created_at: String? = null
) {
    val streamUrl: String get() = VIDEO_BUCKET_URL + fichier_path
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(8, 13, 27)
        window.navigationBarColor = android.graphics.Color.rgb(8, 13, 27)
        setContent { AlbertKaScreen() }
    }
}

@Composable
private fun AlbertKaScreen() {
    var videos by remember { mutableStateOf<List<VideoItem>>(emptyList()) }
    var message by remember { mutableStateOf("Connexion à Supabase…") }
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        try {
            withContext(Dispatchers.IO) {
                if (supabase.auth.currentSessionOrNull() == null) {
                    supabase.auth.signInAnonymously()
                }
                val response = supabase.functions.invoke(
                    function = "albertka-feed",
                    body = buildJsonObject {
                        put("action", "feed")
                        put("offset", 0)
                        put("limit", 3)
                    }
                )
                val result = response.body<FeedResponse>()
                videos = result.videos
                message = if (videos.isEmpty()) "Aucune vidéo disponible pour le moment." else ""
            }
        } catch (e: Exception) {
            message = "Connexion impossible : ${e.message ?: "réessayez."}"
        } finally {
            loading = false
        }
    }

    MaterialTheme(colorScheme = darkColorScheme(
        primary = Color(0xFFFFC928),
        background = Color(0xFF080D1B),
        surface = Color(0xFF111A2D)
    )) {
        Column(Modifier.fillMaxSize().background(Color(0xFF080D1B))) {
            Row(
                Modifier.fillMaxWidth().background(Color(0xFF10192B)).padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("AK", color = Color(0xFFFFC928), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black)
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("ALBERT-KA", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("Application des vidéos", color = Color.LightGray, style = MaterialTheme.typography.labelSmall)
                }
            }
            if (loading) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = Color(0xFFFFC928))
                }
            } else if (videos.isEmpty()) {
                Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                    Text(message, color = Color.White)
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    itemsIndexed(videos, key = { _, video -> video.id }) { index, video ->
                        NativeVideoCard(video = video, autoplay = index == 0)
                    }
                }
            }
        }
    }
}

@Composable
private fun NativeVideoCard(video: VideoItem, autoplay: Boolean) {
    val context = LocalContext.current
    val player = remember(video.id) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(video.streamUrl))
            repeatMode = Player.REPEAT_MODE_OFF
            playWhenReady = autoplay
            prepare()
        }
    }
    DisposableEffect(player) {
        onDispose { player.release() }
    }

    Column(
        Modifier.fillMaxWidth().padding(horizontal = 10.dp)
            .background(Color(0xFF111A2D), RoundedCornerShape(14.dp))
    ) {
        AndroidView(
            factory = { ctx ->
                PlayerView(ctx).apply {
                    this.player = player
                    useController = true
                    setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                }
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 220.dp, max = 440.dp)
        )
        Column(Modifier.padding(12.dp)) {
            Text(video.nom_createur ?: "Créateur ALBERT-KA", color = Color(0xFFFFD34E), fontWeight = FontWeight.Bold)
            if (!video.description.isNullOrBlank()) {
                Spacer(Modifier.height(4.dp))
                Text(video.description, color = Color.White)
            }
            Text("Vues : ${video.vues ?: 0}", color = Color.LightGray, style = MaterialTheme.typography.labelSmall)
        }
    }
}
