package app.spineless.auth

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

class GoogleSignInHelper(private val context: Context) {
    suspend fun requestIdToken(serverClientId: String): Result<String> =
        runCatching {
            val option =
                GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(serverClientId)
                    .build()
            val request =
                GetCredentialRequest.Builder()
                    .addCredentialOption(option)
                    .build()
            val result = CredentialManager.create(context).getCredential(context, request)
            val googleCred = GoogleIdTokenCredential.createFrom(result.credential.data)
            googleCred.idToken
        }
}
