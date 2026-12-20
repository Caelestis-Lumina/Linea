param([ValidateSet('Release','Installer','Smoke','Web','Fullscreen','Wave','Clips','MKV','Library','AI','Storage')][string]$Mode='Release')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $release=$Mode -in @('Release','Installer')
    $folder=if($Mode -eq 'Installer'){'build\installer\desktop'}elseif($release){'dist\Linea'}else{'build\tests\host'}
    $target=Join-Path $root $folder
    $binary=Join-Path $target 'Linea.exe'
    if (Get-Process -Name 'Linea' -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $binary}) {
        throw "Please close $binary before rebuilding."
    }
    [void][IO.Directory]::CreateDirectory($target)
    if($Mode -eq 'Release'){[void][IO.Directory]::CreateDirectory((Join-Path $root 'Media'))}
    & python scripts\build_web.py $target
    if ($LASTEXITCODE -ne 0) {throw 'Web build failed.'}
    if ($Mode -eq 'Web') {return}
    & "$PSScriptRoot\prepare.ps1" -Target $target
    $engine=Join-Path $target 'engine'
    [void][IO.Directory]::CreateDirectory($engine)
    foreach($file in 'worker.py','clip.py','waveform.py','mkv.py'){
        Copy-Item -LiteralPath "src\engine\$file" -Destination $engine -Force
    }
    Copy-Item -LiteralPath 'assets\sample\coast-evening.png' -Destination (Join-Path $engine 'coast.png') -Force
    Copy-Item -LiteralPath 'assets\sample\coast.wav' -Destination $engine -Force
    Copy-Item -LiteralPath 'docs\使用说明.txt' -Destination $target -Force
    Copy-Item -LiteralPath 'LICENSE' -Destination (Join-Path $target 'Linea-LICENSE.txt') -Force
    $compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    $flags=@('/nologo','/target:winexe','/platform:x64','/codepage:65001','/win32icon:assets\brand\app.ico',
             '/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/reference:System.Web.Extensions.dll',
             "/reference:$target\Microsoft.Web.WebView2.WinForms.dll","/reference:$target\Microsoft.Web.WebView2.Core.dll")
    $sources=@('src\desktop\Studio.cs','src\desktop\WindowFrame.cs','src\desktop\LocalAI.cs','src\desktop\MediaLibrary.cs')
    if(!$release){
        $symbols=@{Smoke='CHECK'; Fullscreen='CHECK;FULLCHECK'; Wave='CHECK;AICHECK;WAVECHECK';
                   Clips='CHECK;AICHECK;CLIPCHECK'; MKV='CHECK;AICHECK;MKVCHECK;CLIPCHECK'; Library='CHECK;AICHECK;LIBRARYCHECK'; AI='CHECK;AICHECK'; Storage='CHECK;STORAGECHECK'}
        $flags+='/define:'+$symbols[$Mode]
        $sources+=@(Get-ChildItem -Path 'tests\desktop\*.cs' -File | ForEach-Object {$_.FullName})
    }
    & $compiler @flags "/out:$binary" @sources
    if ($LASTEXITCODE -ne 0) {throw 'Desktop compilation failed.'}
    Write-Output "Built $binary"
} finally {Pop-Location}
