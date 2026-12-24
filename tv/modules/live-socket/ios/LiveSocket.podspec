Pod::Spec.new do |s|
  s.name           = 'LiveSocket'
  s.version        = '1.0.0'
  s.summary        = 'A live connection that uses TLS 1.3'
  s.license        = 'Apache-2.0'
  s.author         = 'Bundu Family Home'
  s.homepage       = 'https://home.bundu.family'
  s.platforms      = { :ios => '16.4', :tvos => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/bryanfawcett/bundu-family-home.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
