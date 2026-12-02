param(
  [string]$BlenderExe = 'F:\Blander\blender.exe',
  [string]$InputBlend,
  [string]$OutputRoot
)

$ErrorActionPreference = 'Stop'

$editorDirectory = Join-Path $PSScriptRoot 'tula_city_tiles\center\road_editor'
if (-not $InputBlend) {
  $InputBlend = Join-Path $editorDirectory 'tula_center_roads_editor_easy.blend'
}
if (-not $OutputRoot) {
  $OutputRoot = Join-Path $editorDirectory 'candidate_builds'
}

$InputBlend = [System.IO.Path]::GetFullPath($InputBlend)
$OutputRoot = [System.IO.Path]::GetFullPath($OutputRoot)
$BlenderExe = [System.IO.Path]::GetFullPath($BlenderExe)
$builder = Join-Path $PSScriptRoot 'build_tula_road_collision_poc.py'
$inputManifest = Join-Path $PSScriptRoot 'tula_city_tiles\center\road_collision_poc_vehwide_glo30_smooth_v16_union_conforming\tula_city_sector_center_vehwide_v16_quad_union_integrated_manifest.json'

foreach ($requiredFile in @($BlenderExe, $InputBlend, $builder, $inputManifest)) {
  if (-not (Test-Path -LiteralPath $requiredFile -PathType Leaf)) {
    throw "Required file was not found: $requiredFile"
  }
}

$buildDirectory = Join-Path $OutputRoot ("build-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $buildDirectory) {
  throw "Build output already exists: $buildDirectory"
}

$manifest = Get-Content -LiteralPath $inputManifest -Raw | ConvertFrom-Json
if (-not $manifest.world_origin -or -not $manifest.world_origin.gta_world) {
  throw "Road input manifest is missing world_origin.gta_world: $inputManifest"
}
$manifest.world_origin.gta_world.z = 100.73
New-Item -ItemType Directory -Path $buildDirectory | Out-Null
$buildManifest = Join-Path $buildDirectory 'input_manifest_z70.json'
$manifestJson = $manifest | ConvertTo-Json -Depth 100
[System.IO.File]::WriteAllText(
  $buildManifest,
  $manifestJson,
  (New-Object System.Text.UTF8Encoding($false))
)

$blenderArguments = @(
  '--background',
  '--python', $builder,
  '--',
  '--input-blend', $InputBlend,
  '--input-manifest', $buildManifest,
  '--output-dir', $buildDirectory,
  '--asset-name', 'tula_center_roads_user_edit',
  '--tile-divisions', '9',
  '--road-clearance-reduction', '0.08',
  '--minimum-road-ground-clearance', '0.05',
  '--road-dissolve-angle', '0.5',
  '--road-visual-dissolve-angle', '0.25',
  '--road-smoothing-iterations', '2',
  '--road-height-offset-gta', '0.1'
)

$logPrefix = Join-Path $env:TEMP ("tula-road-build-" + [Guid]::NewGuid().ToString('N'))
$stdoutPath = "$logPrefix.stdout.log"
$stderrPath = "$logPrefix.stderr.log"
$argumentLine = ($blenderArguments | ForEach-Object {
  '"' + ($_ -replace '"', '\"') + '"'
}) -join ' '
$blenderProcess = Start-Process `
  -FilePath $BlenderExe `
  -ArgumentList $argumentLine `
  -NoNewWindow `
  -Wait `
  -PassThru `
  -RedirectStandardOutput $stdoutPath `
  -RedirectStandardError $stderrPath
$blenderExitCode = $blenderProcess.ExitCode
$blenderOutput = @(Get-Content -LiteralPath $stdoutPath)
$blenderErrorOutput = @(Get-Content -LiteralPath $stderrPath)
$allBlenderOutput = @($blenderOutput) + @($blenderErrorOutput)
$hasSuccessMarker = [bool]($allBlenderOutput | Where-Object {
  $_ -match 'ROAD_COLLISION_POC_OK'
})
$hasTraceback = [bool]($allBlenderOutput | Where-Object {
  $_ -match 'Traceback \(most recent call last\):'
})
$blenderOutput | ForEach-Object { Write-Output $_ }
$blenderErrorOutput | ForEach-Object { Write-Output $_ }
Remove-Item -LiteralPath $stdoutPath, $stderrPath -Force
if ($blenderExitCode -ne 0) {
  throw "Blender road build failed with exit code $blenderExitCode. Partial output: $buildDirectory"
}
if (-not $hasSuccessMarker -or $hasTraceback) {
  throw "Blender did not report a successful road build. Partial output: $buildDirectory"
}

Write-Output "Candidate build completed: $buildDirectory"
Write-Output 'This script does not change the active test-runtime or production.'
