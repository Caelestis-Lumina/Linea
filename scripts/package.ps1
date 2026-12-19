# Build locally. Only explicitly listed files can be included in a release.
param(
    [ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.]+)?$')][string]$Version,
    [switch]$VerifyOnly
)
$ErrorActionPreference='Stop'
if(!$VerifyOnly -and !$Version){throw 'Specify -Version major.minor.patch or use -VerifyOnly.'}
$root=Split-Path -Parent $PSScriptRoot
$target=Join-Path $root 'dist\Linea'
$out=Join-Path $root 'releases'
if(!$VerifyOnly){& "$PSScriptRoot\build.ps1"}
$files=@(
    'Linea.exe','studio.html','使用说明.txt','LICENSE.txt','NOTICE.txt',
    'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll',
    'engine/worker.py','engine/waveform.py','engine/clip.py','engine/coast.wav','engine/coast.png'
)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
foreach($name in $files){
    $file=Get-Item -LiteralPath (Join-Path $target $name) -Force
    if(!$file.Length -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
       ($file.Directory.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw "Invalid release input: $name"}
}
$memory=[IO.MemoryStream]::new()
try{
    $zip=[IO.Compression.ZipArchive]::new($memory,[IO.Compression.ZipArchiveMode]::Create,$true,[Text.Encoding]::UTF8)
    try {
        foreach($name in $files){
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $target $name),"Linea/$name")
        }
    }finally{$zip.Dispose()}
    $memory.Position=0
    $check=[IO.Compression.ZipArchive]::new($memory,[IO.Compression.ZipArchiveMode]::Read,$true,[Text.Encoding]::UTF8)
    try {
        if($check.Entries.Count -ne $files.Count){throw 'Unexpected archive entry count.'}
        foreach($name in $files){
            $entry=$check.GetEntry("Linea/$name")
            if(!$entry){throw "Missing: $name"}
            $stream=$entry.Open()
            try{$readHash=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash}finally{$stream.Dispose()}
            if($readHash -ne (Get-FileHash -LiteralPath (Join-Path $target $name)).Hash){throw "Mismatch: $name"}
        }
    }finally{$check.Dispose()}
    Write-Output "Verified $($files.Count) desktop files. Models, private data and Python runtime excluded."
    if(!$VerifyOnly){
        [void][IO.Directory]::CreateDirectory($out)
        $path=Join-Path $out "Linea-$Version-win-x64.zip"
        $dest=[IO.File]::Open($path,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
        try{$memory.WriteTo($dest)}finally{$dest.Dispose()}
        Get-FileHash -LiteralPath $path -Algorithm SHA256
    }
}finally{$memory.Dispose()}
