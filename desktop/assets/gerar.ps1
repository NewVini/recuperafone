# Gera recuperafone.ico e logo.png a partir da marca (frontend/src). Rodar so quando a marca mudar:
#   powershell -ExecutionPolicy Bypass -File desktop/assets/gerar.ps1
Add-Type -AssemblyName System.Drawing
$src = Join-Path $PSScriptRoot '..\..\frontend\src'
function Resize-Image($path, $w, $h) {
  $i = [System.Drawing.Image]::FromFile((Resolve-Path $path)); $b = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'; $g.SmoothingMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  $g.DrawImage($i, (New-Object System.Drawing.Rectangle 0, 0, $w, $h)); $g.Dispose(); $i.Dispose(); return $b
}
$logo = Resize-Image (Join-Path $src 'logo-dark.png') 480 175
$logo.Save((Join-Path $PSScriptRoot 'logo.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# .ico: ate 64 px em BMP de 32 bits (aceito por todo lugar do Windows), 256 px em PNG
$entries = @()
foreach ($s in 16, 20, 24, 32, 40, 48, 64, 256) {
  $b = Resize-Image (Join-Path $src 'favicon.png') $s $s
  $ms = New-Object System.IO.MemoryStream
  if ($s -eq 256) { $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png) }
  else {
    $w = New-Object System.IO.BinaryWriter $ms
    $w.Write([int]40); $w.Write([int]$s); $w.Write([int]($s * 2)); $w.Write([int16]1); $w.Write([int16]32); 1..6 | ForEach-Object { $w.Write([int]0) }
    for ($y = $s - 1; $y -ge 0; $y--) { for ($x = 0; $x -lt $s; $x++) { $c = $b.GetPixel($x, $y); $w.Write([byte]$c.B); $w.Write([byte]$c.G); $w.Write([byte]$c.R); $w.Write([byte]$c.A) } }
    $mask = New-Object byte[] ([int]([math]::Ceiling($s / 32.0) * 4 * $s)); $w.Write($mask); $w.Flush()
  }
  $entries += , @($s, $ms.ToArray())
}
$out = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $out
$w.Write([int16]0); $w.Write([int16]1); $w.Write([int16]$entries.Count); $off = 6 + 16 * $entries.Count
foreach ($e in $entries) { $n = if ($e[0] -eq 256) { 0 } else { $e[0] }; $w.Write([byte]$n); $w.Write([byte]$n); $w.Write([byte]0); $w.Write([byte]0); $w.Write([int16]1); $w.Write([int16]32); $w.Write([int]$e[1].Length); $w.Write([int]$off); $off += $e[1].Length }
foreach ($e in $entries) { $w.Write([byte[]]$e[1]) }
$w.Flush(); [System.IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'recuperafone.ico'), $out.ToArray())
"pronto: $($entries.Count) tamanhos, $($out.Length) bytes"
