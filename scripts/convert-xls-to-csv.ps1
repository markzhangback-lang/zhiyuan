param(
  [Parameter(Mandatory=$true)]
  [string]$InputPath,

  [Parameter(Mandatory=$true)]
  [string]$OutputPath
)

$resolvedInput = Resolve-Path -LiteralPath $InputPath
$resolvedOutput = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
$outputDir = Split-Path -Parent $resolvedOutput

if (-not (Test-Path -LiteralPath $outputDir)) {
  New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
}

$excel = $null
$workbook = $null

try {
  $excel = New-Object -ComObject Excel.Application
  $excel.Visible = $false
  $excel.DisplayAlerts = $false

  $workbook = $excel.Workbooks.Open($resolvedInput.Path)
  $worksheet = $workbook.Worksheets.Item(1)
  $worksheet.SaveAs($resolvedOutput, 6)

  Write-Output "convert ok: $resolvedOutput"
}
finally {
  if ($workbook -ne $null) {
    $workbook.Close($false)
  }
  if ($excel -ne $null) {
    $excel.Quit()
  }
  [System.GC]::Collect()
  [System.GC]::WaitForPendingFinalizers()
}
