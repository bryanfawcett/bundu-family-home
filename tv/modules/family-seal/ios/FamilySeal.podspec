Pod::Spec.new do |s|
  s.name           = 'FamilySeal'
  s.version        = '1.0.0'
  s.summary        = 'The encryption library in seal/'
  s.license        = 'Apache-2.0'
  s.author         = 'Bundu Family'
  s.homepage       = 'https://home.bundu.family'
  s.platforms      = { :ios => '16.4', :tvos => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/bryanfawcett/bundu-family-home.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '*.{h,swift}'
  # seal/build-app.sh makes it.
  s.vendored_frameworks = 'FamilySealCore.xcframework'
  # Rust has no ready-made tvOS simulator for Intel, so Apple's own chips only.
  simulators = {
    'EXCLUDED_ARCHS[sdk=iphonesimulator*]' => 'x86_64',
    'EXCLUDED_ARCHS[sdk=appletvsimulator*]' => 'x86_64'
  }
  s.pod_target_xcconfig = simulators.merge('DEFINES_MODULE' => 'YES')
  s.user_target_xcconfig = simulators
end
