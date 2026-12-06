[CmdletBinding()]
param(
    [ValidateSet('30', '90')]
    [string]$DemResolution = '90',
    [string]$ClipBoundaryGeoJson,
    [string]$OutputPrefix,
    [string]$GridBoundaryGeoJson,
    [string]$InputBlend,
    [string]$InputManifest,
    [switch]$TerrainOnly,
    [string]$GridOutputPath,
    [string]$GridMetadataOutputPath,
    [ValidateRange(0.5, 100.0)]
    [double]$RibbonMaxSegmentLength = 6.0,
    [ValidateRange(0.0, 1.0)]
    [double]$TerrainSmoothingStrength = 0.5
)

$ErrorActionPreference = 'Stop'

$scriptDirectory = $PSScriptRoot
$blenderPath = 'F:\Blander\blender.exe'
$demProfile = if ($DemResolution -eq '30') {
    @{
        TileName = 'Copernicus_DSM_COG_10_N54_00_E037_00_DEM.tif'
        TileWidth = 2400
        TileHeight = 3600
        PixelStepLongitude = 1.0 / 2400.0
        PixelStepLatitude = 1.0 / 3600.0
        Product = 'Copernicus DEM GLO-30'
        Url = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N54_00_E037_00_DEM/Copernicus_DSM_COG_10_N54_00_E037_00_DEM.tif'
    }
}
else {
    @{
        TileName = 'Copernicus_DSM_COG_30_N54_00_E037_00_DEM.tif'
        TileWidth = 800
        TileHeight = 1200
        PixelStepLongitude = 1.0 / 800.0
        PixelStepLatitude = 1.0 / 1200.0
        Product = 'Copernicus DEM GLO-90'
        Url = 'https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_30_N54_00_E037_00_DEM/Copernicus_DSM_COG_30_N54_00_E037_00_DEM.tif'
    }
}
$demPath = Join-Path $scriptDirectory "source\$($demProfile.TileName)"
$boundaryPath = Join-Path $scriptDirectory 'source\tula_city_boundary.geojson'
if ([string]::IsNullOrWhiteSpace($GridBoundaryGeoJson)) {
    $GridBoundaryGeoJson = $boundaryPath
}
if ([string]::IsNullOrWhiteSpace($InputBlend)) {
    $InputBlend = Join-Path $scriptDirectory 'tula_city_greybox_gta_fit.blend'
}
if ([string]::IsNullOrWhiteSpace($InputManifest)) {
    $InputManifest = Join-Path $scriptDirectory 'tula_city_greybox_gta_fit_manifest.json'
}
$builderPath = Join-Path $scriptDirectory 'build_tula_terrain_preview.py'
if ([string]::IsNullOrWhiteSpace($GridOutputPath)) {
    $gridPath = Join-Path $scriptDirectory "source\tula_city_dem_grid_${DemResolution}m.f32"
}
else {
    $gridPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($GridOutputPath)
}
if ([string]::IsNullOrWhiteSpace($GridMetadataOutputPath)) {
    $metadataPath = Join-Path $scriptDirectory "source\tula_city_dem_grid_${DemResolution}m.json"
}
else {
    $metadataPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($GridMetadataOutputPath)
}
if ([string]::IsNullOrWhiteSpace($OutputPrefix)) {
    $OutputPrefix = Join-Path $scriptDirectory 'tula_city_greybox_gta_fit_terrain_preview'
}

foreach ($requiredPath in @($blenderPath, $demPath, $GridBoundaryGeoJson, $InputBlend, $InputManifest, $builderPath)) {
    if (-not (Test-Path -LiteralPath $requiredPath -PathType Leaf)) {
        throw "Required terrain input not found: $requiredPath"
    }
}
if ($ClipBoundaryGeoJson -and -not (Test-Path -LiteralPath $ClipBoundaryGeoJson -PathType Leaf)) {
    throw "Terrain clip boundary not found: $ClipBoundaryGeoJson"
}

$boundaryDocument = Get-Content -LiteralPath $GridBoundaryGeoJson -Raw -Encoding UTF8 | ConvertFrom-Json
if ($boundaryDocument.type -ne 'FeatureCollection' -or $boundaryDocument.features.Count -ne 1) {
    throw 'The DEM crop boundary must be a one-feature GeoJSON FeatureCollection.'
}

$geometry = $boundaryDocument.features[0].geometry
$longitudes = New-Object 'System.Collections.Generic.List[double]'
$latitudes = New-Object 'System.Collections.Generic.List[double]'
if ($geometry.type -eq 'Polygon') {
    foreach ($ring in $geometry.coordinates) {
        foreach ($point in $ring) {
            [void]$longitudes.Add([double]$point[0])
            [void]$latitudes.Add([double]$point[1])
        }
    }
}
elseif ($geometry.type -eq 'MultiPolygon') {
    foreach ($polygon in $geometry.coordinates) {
        foreach ($ring in $polygon) {
            foreach ($point in $ring) {
                [void]$longitudes.Add([double]$point[0])
                [void]$latitudes.Add([double]$point[1])
            }
        }
    }
}
else {
    throw "Unsupported city boundary geometry: $($geometry.type)"
}

if ($longitudes.Count -eq 0 -or $latitudes.Count -eq 0) {
    throw 'The city boundary contains no coordinates.'
}

$west = ($longitudes | Measure-Object -Minimum).Minimum
$east = ($longitudes | Measure-Object -Maximum).Maximum
$south = ($latitudes | Measure-Object -Minimum).Minimum
$north = ($latitudes | Measure-Object -Maximum).Maximum

$tileLeftPixelCenterLongitude = $null
$tileTopPixelCenterLatitude = $null
$pixelStepLongitude = $null
$pixelStepLatitude = $null
$stream = $null

try {
    Add-Type -AssemblyName PresentationCore
    Add-Type -AssemblyName WindowsBase

    $stream = [System.IO.File]::OpenRead($demPath)
    $decoder = [System.Windows.Media.Imaging.TiffBitmapDecoder]::new(
        $stream,
        [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat,
        [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad
    )
    $frame = $decoder.Frames[0]
    if ($frame.Format.ToString() -ne 'Gray32Float') {
        throw "Expected a Gray32Float DEM, got $($frame.Format)."
    }

    $bitmap = [System.Windows.Media.Imaging.FormatConvertedBitmap]::new(
        $frame,
        [System.Windows.Media.PixelFormats]::Gray32Float,
        $null,
        0
    )
    $rasterWidth = $bitmap.PixelWidth
    $rasterHeight = $bitmap.PixelHeight
    if ($rasterWidth -ne $demProfile.TileWidth -or $rasterHeight -ne $demProfile.TileHeight) {
        throw "Unexpected Copernicus tile dimensions: $rasterWidth x $rasterHeight."
    }
    $pixelScale = [double[]]$frame.Metadata.GetQuery('/ifd/{ushort=33550}')
    $tiePoints = [double[]]$frame.Metadata.GetQuery('/ifd/{ushort=33922}')
    $geoKeys = [uint16[]]$frame.Metadata.GetQuery('/ifd/{ushort=34735}')
    if ($pixelScale.Length -lt 2 -or $tiePoints.Length -lt 6 -or $geoKeys.Length -lt 4) {
        throw 'Copernicus tile is missing required GeoTIFF georeferencing tags.'
    }
    if ([Math]::Abs($pixelScale[0] - $demProfile.PixelStepLongitude) -gt 1e-12 -or
        [Math]::Abs($pixelScale[1] - $demProfile.PixelStepLatitude) -gt 1e-12) {
        throw 'Copernicus tile pixel scale does not match the selected product.'
    }
    $rasterType = $null
    for ($index = 0; $index -lt $geoKeys[3]; $index++) {
        $keyOffset = 4 + ($index * 4)
        if ($keyOffset + 3 -ge $geoKeys.Length) {
            throw 'Copernicus tile has a malformed GeoTIFF key directory.'
        }
        if ($geoKeys[$keyOffset] -eq 1025 -and
            $geoKeys[$keyOffset + 1] -eq 0 -and
            $geoKeys[$keyOffset + 2] -eq 1) {
            $rasterType = $geoKeys[$keyOffset + 3]
        }
    }
    if ($rasterType -ne 2) {
        throw "Expected RasterPixelIsPoint GeoTIFF data, got raster type $rasterType."
    }
    if ($tiePoints[0] -ne 0 -or $tiePoints[1] -ne 0) {
        throw 'Copernicus tile origin tiepoint is not at raster pixel (0, 0).'
    }
    $tileLeftPixelCenterLongitude = $tiePoints[3]
    $tileTopPixelCenterLatitude = $tiePoints[4]
    $pixelStepLongitude = $pixelScale[0]
    $pixelStepLatitude = $pixelScale[1]

    $rasterBytes = New-Object byte[] ($rasterWidth * $rasterHeight * 4)
    $bitmap.CopyPixels($rasterBytes, $rasterWidth * 4, 0)

    $columnStart = [Math]::Max(0, [int][Math]::Floor(($west - $tileLeftPixelCenterLongitude) / $pixelStepLongitude) - 1)
    $columnEnd = [Math]::Min($rasterWidth, [int][Math]::Ceiling(($east - $tileLeftPixelCenterLongitude) / $pixelStepLongitude) + 2)
    $rowStart = [Math]::Max(0, [int][Math]::Floor(($tileTopPixelCenterLatitude - $north) / $pixelStepLatitude) - 1)
    $rowEnd = [Math]::Min($rasterHeight, [int][Math]::Ceiling(($tileTopPixelCenterLatitude - $south) / $pixelStepLatitude) + 2)
    $gridWidth = $columnEnd - $columnStart
    $gridHeight = $rowEnd - $rowStart
    if ($gridWidth -lt 2 -or $gridHeight -lt 2) {
        throw "Invalid cropped DEM grid dimensions: $gridWidth x $gridHeight."
    }

    New-Item -ItemType Directory -Path (Split-Path -Parent $gridPath) -Force | Out-Null
    New-Item -ItemType Directory -Path (Split-Path -Parent $metadataPath) -Force | Out-Null
    $gridBytes = New-Object byte[] ($gridWidth * $gridHeight * 4)
    for ($row = 0; $row -lt $gridHeight; $row++) {
        $sourceOffset = (($row + $rowStart) * $rasterWidth + $columnStart) * 4
        $destinationOffset = $row * $gridWidth * 4
        [System.Buffer]::BlockCopy($rasterBytes, $sourceOffset, $gridBytes, $destinationOffset, $gridWidth * 4)
    }
    [System.IO.File]::WriteAllBytes($gridPath, $gridBytes)

    $gridMetadata = @{
        source_tile = $demProfile.TileName
        source_url = $demProfile.Url
        dem_product = $demProfile.Product
        source_md5 = (Get-FileHash -LiteralPath $demPath -Algorithm MD5).Hash
        source_resolution_m = [int]$DemResolution
        width = $gridWidth
        height = $gridHeight
        first_column = $columnStart
        first_row = $rowStart
        tile_left_pixel_center_longitude = $tileLeftPixelCenterLongitude
        tile_top_pixel_center_latitude = $tileTopPixelCenterLatitude
        pixel_step_longitude = $pixelStepLongitude
        pixel_step_latitude = $pixelStepLatitude
        raster_type = 'PixelIsPoint'
        boundary_wgs84 = @{
            west = $west
            south = $south
            east = $east
            north = $north
        }
        sample_order = 'north-to-south, west-to-east, float32 little-endian'
    }
    $gridMetadata | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $metadataPath -Encoding UTF8

    $stream.Dispose()
    $stream = $null

    $blenderArguments = @(
        '--background',
        '--python-exit-code',
        '1',
        '--python',
        $builderPath,
        '--',
        '--input-blend',
        $InputBlend,
        '--input-manifest',
        $InputManifest,
        '--grid-file',
        $gridPath,
        '--grid-metadata',
        $metadataPath,
        '--output-prefix',
        $OutputPrefix,
        '--ribbon-max-segment-length',
        $RibbonMaxSegmentLength.ToString([Globalization.CultureInfo]::InvariantCulture),
        '--terrain-smoothing-strength',
        $TerrainSmoothingStrength.ToString([Globalization.CultureInfo]::InvariantCulture)
    )
    if ($ClipBoundaryGeoJson) {
        $blenderArguments += @('--clip-boundary-geojson', (Resolve-Path -LiteralPath $ClipBoundaryGeoJson).Path)
    }
    if ($TerrainOnly) {
        $blenderArguments += '--terrain-only'
    }
    & $blenderPath @blenderArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Blender terrain generation failed with exit code $LASTEXITCODE."
    }

    foreach ($outputPath in @("$outputPrefix.blend", "${outputPrefix}_manifest.json")) {
        if (-not (Test-Path -LiteralPath $outputPath -PathType Leaf)) {
            throw "Terrain generation did not create expected output: $outputPath"
        }
    }
}
finally {
    if ($null -ne $stream) {
        $stream.Dispose()
    }
}
