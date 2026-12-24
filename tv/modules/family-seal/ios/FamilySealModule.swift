import ExpoModulesCore

/// The encryption library in seal/. Requests and answers are JSON: seal/src/native.rs.
public final class FamilySealModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FamilySeal")

    Function("call") { (request: String) -> String in
      guard let answer = family_seal_call(request) else { return "" }
      defer { family_seal_free(answer) }
      return String(cString: answer)
    }

    // Never part of a backup: a phone set up from one would use a key twice.
    // Apple TV lets apps keep files in its caches only, and may clear those.
    Constant("folder") { () throws -> String in
      #if os(tvOS)
        let place = FileManager.SearchPathDirectory.cachesDirectory
      #else
        let place = FileManager.SearchPathDirectory.applicationSupportDirectory
      #endif
      let files = FileManager.default
      var folder = try files.url(for: place, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("family-seal", isDirectory: true)
      try files.createDirectory(at: folder, withIntermediateDirectories: true)
      var kept = URLResourceValues()
      kept.isExcludedFromBackup = true
      try folder.setResourceValues(kept)
      return folder.path
    }
  }
}
