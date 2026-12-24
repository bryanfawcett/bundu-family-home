package family.bundu.seal

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The encryption library in seal/. Requests and answers are JSON: seal/src/native.rs. */
class FamilySealModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FamilySeal")

    Function("call") { request: String -> FamilySealCore.call(request) }

    // Never part of a backup: a phone set up from one would use a key twice.
    Function("folder") {
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      context.noBackupFilesDir.path
    }
  }
}

/** The names are part of how the library finds the way here. */
internal object FamilySealCore {
  init {
    System.loadLibrary("family_seal")
  }

  @JvmStatic
  external fun call(request: String): String
}
