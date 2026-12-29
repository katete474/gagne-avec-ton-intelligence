plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.albertka.phoneserver"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.albertka.phoneserver.v3"
        minSdk = 23
        targetSdk = 34
        versionCode = 7
        versionName = "0.1.6"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("org.nanohttpd:nanohttpd:2.3.1")
}
