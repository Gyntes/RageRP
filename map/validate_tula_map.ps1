param(
  [string]$MapDirectory = $PSScriptRoot,
  [switch]$Pilot,
  [switch]$CityNetwork
)

$ErrorActionPreference = 'Stop'
if ($Pilot -and $CityNetwork) {
  throw 'Choose either -Pilot or -CityNetwork, not both.'
}

function Get-XmlCounts {
  param([string]$Path)

  $xml = New-Object System.Xml.XmlDocument
  $xml.Load($Path)
  [PSCustomObject]@{
    nodes = @($xml.SelectNodes('/osm/node')).Count
    ways = @($xml.SelectNodes('/osm/way')).Count
    relations = @($xml.SelectNodes('/osm/relation')).Count
  }
}

function Test-File {
  param([string]$Name)
  $path = Join-Path $MapDirectory $Name
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    throw "Required file is missing: $Name"
  }
  $item = Get-Item -LiteralPath $path
  if ($item.Length -le 0) {
    throw "Required file is empty: $Name"
  }
  return $item
}

function Get-ObjSummary {
  param(
    [string]$Path,
    [string]$BuildingMarker,
    [string]$RoadMarker
  )

  $counts = @{ vertices = 0; faces = 0; buildings = 0; roads = 0 }
  $reader = [System.IO.File]::OpenText($Path)
  try {
    while ($null -ne ($line = $reader.ReadLine())) {
      if ($line.StartsWith('v ')) { $counts.vertices++ }
      elseif ($line.StartsWith('f ')) { $counts.faces++ }
      elseif ($line -ceq $BuildingMarker) { $counts.buildings++ }
      elseif ($line -ceq $RoadMarker) { $counts.roads++ }
    }
  } finally {
    $reader.Dispose()
  }
  return [PSCustomObject]$counts
}

$osmName = if ($Pilot) {
  'source\tula_pilot.osm'
} elseif ($CityNetwork) {
  'source\tula_city_network.osm'
} else {
  'source\tula_center.osm'
}
$geoJsonName = if ($Pilot) {
  'tula_pilot_features.geojson'
} elseif ($CityNetwork) {
  'tula_city_network_features.geojson'
} else {
  'tula_center_features.geojson'
}
$svgName = if ($Pilot) {
  'tula_pilot_detailed.svg'
} elseif ($CityNetwork) {
  'tula_city_network_detailed.svg'
} else {
  'tula_center_detailed.svg'
}

$osm = Test-File $osmName
$geojson = Test-File $geoJsonName
$svg = Test-File $svgName
if (-not $Pilot -and -not $CityNetwork) {
  [void](Test-File 'tula_center_greybox.obj')
  [void](Test-File 'tula_center_greybox.mtl')
}
$manifestName = if ($CityNetwork) { 'tula_city_greybox_manifest.json' } else { 'tula_pilot_manifest.json' }
$manifest = Test-File $manifestName
$cityBoundary = Test-File 'source\tula_city_boundary.geojson'

$osmCounts = Get-XmlCounts $osm.FullName
$geoCollection = Get-Content -LiteralPath $geojson.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
$boundaryCollection = Get-Content -LiteralPath $cityBoundary.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
if ($boundaryCollection.type -ne 'FeatureCollection' -or
    @($boundaryCollection.features).Count -ne 1 -or
    $boundaryCollection.features[0].properties.osm_id -ne 2538203 -or
    $boundaryCollection.features[0].geometry.type -ne 'MultiPolygon' -or
    @($boundaryCollection.features[0].geometry.coordinates).Count -lt 1) {
  throw 'Tula city boundary GeoJSON is invalid or does not match OSM relation 2538203.'
}
$lineCount = @($geoCollection.features | Where-Object { $_.geometry.type -eq 'LineString' }).Count
$pointCount = @($geoCollection.features | Where-Object { $_.geometry.type -eq 'Point' }).Count
$polygonCount = @($geoCollection.features | Where-Object { $_.geometry.type -eq 'Polygon' }).Count

$objVertices = $null
$objFaces = $null
$objBuildings = $null
$objRoadSegments = $null
$objBytes = $null
if (-not $Pilot -and -not $CityNetwork) {
  $obj = Test-File 'tula_center_greybox.obj'
  $objSummary = Get-ObjSummary -Path $obj.FullName -BuildingMarker 'g buildings' -RoadMarker 'g roads'
  $objVertices = $objSummary.vertices
  $objFaces = $objSummary.faces
  $objBuildings = $objSummary.buildings
  $objRoadSegments = $objSummary.roads
  $objBytes = $obj.Length
} elseif ($Pilot) {
  $obj = Test-File 'tula_pilot_greybox_compact.obj'
  [void](Test-File 'tula_pilot_greybox_compact.mtl')
  [void](Test-File 'tula_pilot_greybox_compact.blend')
  [void](Test-File 'tula_pilot_compact_manifest.json')
  $objSummary = Get-ObjSummary -Path $obj.FullName -BuildingMarker 'o pilot_buildings' -RoadMarker 'o pilot_roads'
  $objVertices = $objSummary.vertices
  $objFaces = $objSummary.faces
  $objBuildings = $objSummary.buildings
  $objRoadSegments = $objSummary.roads
  $objBytes = $obj.Length
} else {
  $obj = Test-File 'tula_city_greybox.obj'
  [void](Test-File 'tula_city_greybox.mtl')
  [void](Test-File 'tula_city_greybox.blend')
  $objSummary = Get-ObjSummary -Path $obj.FullName -BuildingMarker 'o pilot_buildings' -RoadMarker 'o pilot_roads'
  $objVertices = $objSummary.vertices
  $objFaces = $objSummary.faces
  $objBuildings = $objSummary.buildings
  $objRoadSegments = $objSummary.roads
  $objBytes = $obj.Length
}

$manifestData = Get-Content -LiteralPath $manifest.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
$manifestUnits = if ($CityNetwork) { $manifestData.transform.units } else { $manifestData.origin.units }
if ($manifestUnits -ne 'metres') {
  throw 'Map manifest units must be metres.'
}
$cityBoundaryPaths = $null
if ($CityNetwork) {
  if ([int]$manifestData.counts.buildings -le 0 -or
      [int]$manifestData.counts.roads -le 0 -or
      [int]$manifestData.counts.waterways -le 0 -or
      [int]$manifestData.counts.railways -le 0) {
    throw 'City greybox manifest is missing building, road, waterway, or railway geometry.'
  }

  [xml]$svgDocument = Get-Content -LiteralPath $svg.FullName -Raw -Encoding UTF8
  $cityBoundaryPaths = @($svgDocument.SelectNodes("//*[local-name()='path' and @class='city-boundary']")).Count
  if ($cityBoundaryPaths -lt 1) {
    throw 'City network SVG does not contain the boundary overlay.'
  }
}

[PSCustomObject]@{
  osmNodes = $osmCounts.nodes
  osmWays = $osmCounts.ways
  osmRelations = $osmCounts.relations
  geoJsonFeatures = @($geoCollection.features).Count
  geoJsonLines = $lineCount
  geoJsonPoints = $pointCount
  geoJsonPolygons = $polygonCount
  objVertices = $objVertices
  objFaces = $objFaces
  objBuildings = $objBuildings
  objRoadSegments = $objRoadSegments
  cityBoundaryPolygons = @($boundaryCollection.features[0].geometry.coordinates).Count
  cityBoundarySvgPaths = $cityBoundaryPaths
  cityGreyboxCounts = if ($CityNetwork) { $manifestData.counts } else { $null }
  manifestStatus = $manifestData.status
  svgBytes = $svg.Length
  objBytes = $objBytes
  result = 'VALID'
} | Format-List
