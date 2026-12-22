// Inven (조립 재고조사) — 컴퓨존 모바일 재고조사 + 덧대는 화면(cz_inv.js)만 담은 작은 앱 (카메라 · 검수 없음, 조립QC와 따로 설치)
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val runNo = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "kr.pcab.inv"
    compileSdk = 34
    defaultConfig {
        applicationId = "kr.pcab.inv"
        minSdk = 29
        targetSdk = 34
        versionCode = runNo
        versionName = "1.0.$runNo"
    }
    signingConfigs {
        create("rel") {
            storeFile = file(System.getenv("PCAB_KS") ?: "no-key.p12")   // 열쇠는 GitHub 비밀 보관함에만 (저장소에 넣지 않음)
            storePassword = System.getenv("PCAB_KS_PW") ?: ""
            keyAlias = "pcab"
            keyPassword = System.getenv("PCAB_KS_PW") ?: ""
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("rel")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
}
