# アイコンを生成する（Windows / PowerShell + System.Drawing）
# 使い方: pwsh -File scripts/make-icons.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root "icons"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

function New-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  # 角丸の背景（グラデーション）
  $r = [Math]::Max(2, [int]($size * 0.22))
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc(0, 0, $d, $d, 180, 90)
  $path.AddArc($size - $d, 0, $d, $d, 270, 90)
  $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
  $path.AddArc(0, $size - $d, $d, $d, 90, 90)
  $path.CloseFigure()

  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point(0, 0)),
    (New-Object System.Drawing.Point($size, $size)),
    [System.Drawing.Color]::FromArgb(255, 37, 99, 235),
    [System.Drawing.Color]::FromArgb(255, 124, 58, 237)
  )
  $g.FillPath($brush, $path)

  # 下向き矢印
  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $cx = $size / 2.0
  $shaftW = [Math]::Max(1.0, $size * 0.11)
  $top = $size * 0.22
  $neck = $size * 0.52
  $g.FillRectangle($white, [single]($cx - $shaftW / 2), [single]$top, [single]$shaftW, [single]($neck - $top))

  $headW = $size * 0.40
  $headH = $size * 0.24
  $headTop = $neck - $size * 0.01
  $tri = @(
    (New-Object System.Drawing.PointF([single]($cx), [single]($neck + $headH))),
    (New-Object System.Drawing.PointF([single]($cx - $headW / 2), [single]$headTop)),
    (New-Object System.Drawing.PointF([single]($cx + $headW / 2), [single]$headTop))
  )
  $g.FillPolygon($white, $tri)

  # 受け皿のライン
  $trayY = $size * 0.79
  $trayH = [Math]::Max(1.0, $size * 0.085)
  $pad = $size * 0.24
  $g.FillRectangle($white, [single]$pad, [single]$trayY, [single]($size - $pad * 2), [single]$trayH)

  $g.Dispose()
  $bmp
}

foreach ($s in 16, 32, 48, 128, 256) {
  $big = New-IconBitmap(256)
  if ($s -eq 256) {
    $out = $big
  } else {
    $out = New-Object System.Drawing.Bitmap($s, $s)
    $g2 = [System.Drawing.Graphics]::FromImage($out)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g2.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g2.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g2.DrawImage($big, 0, 0, $s, $s)
    $g2.Dispose()
  }
  $file = Join-Path $outDir ("icon{0}.png" -f $s)
  $out.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
  $big.Dispose()
  Write-Output ("wrote {0}" -f $file)
}
