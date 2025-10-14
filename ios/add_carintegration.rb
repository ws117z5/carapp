require 'xcodeproj'

# Open the Xcode project
project_path = '/Users/ws117z5/Dev/react-native/car_app/ios/car_app.xcodeproj'
project = Xcodeproj::Project.open(project_path)

# Find the main target
target = project.targets.find { |t| t.name == 'car_app' }

if target.nil?
  puts "Target 'car_app' not found. Available targets:"
  project.targets.each { |t| puts "  - #{t.name}" }
  exit 1
end

# Find the main group (usually the same name as the project)
main_group = project.main_group.find_subpath('car_app')

if main_group.nil?
  puts "Main group 'car_app' not found. Creating it..."
  main_group = project.main_group.new_group('car_app')
end

# Add CarIntegration files
carintegration_h_path = '/Users/ws117z5/Dev/react-native/car_app/ios/CarIntegration.h'
carintegration_m_path = '/Users/ws117z5/Dev/react-native/car_app/ios/CarIntegration.m'

# Add header file
if File.exist?(carintegration_h_path)
  header_ref = main_group.new_reference(carintegration_h_path)
  header_ref.last_known_file_type = 'sourcecode.c.h'
  puts "Added CarIntegration.h to project"
else
  puts "CarIntegration.h not found at #{carintegration_h_path}"
end

# Add implementation file
if File.exist?(carintegration_m_path)
  impl_ref = main_group.new_reference(carintegration_m_path)
  impl_ref.last_known_file_type = 'sourcecode.c.objc'
  
  # Add to compile sources
  target.add_file_references([impl_ref])
  puts "Added CarIntegration.m to project and build phases"
else
  puts "CarIntegration.m not found at #{carintegration_m_path}"
end

# Save the project
project.save
puts "Project saved successfully!"
puts "CarIntegration files have been added to the Xcode project."
