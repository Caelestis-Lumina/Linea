param([ValidateSet('Smoke','Web','Fullscreen','Storage','Wave','Clips','MKV','Library','AI','All')][string]$Suite='Smoke')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$dir=Join-Path $root 'build\tests\host'
$python=Join-Path $root 'local-ai\py\Scripts\python.exe'
function Invoke-Fixture([string]$Script) {
    & $python -B -I -X utf8 $Script
    if($LASTEXITCODE -ne 0){throw "Failed: $Script"}
}
function Start-HostTest([string]$name) {
    $reports=@{Smoke='check.txt';Fullscreen='full-result.txt';Storage='storage-result.txt'}
    $file=if($reports.ContainsKey($name)){$reports[$name]}else{'ai-result.txt'}
    $report=Join-Path $dir $file
    [IO.File]::WriteAllText($report,'')
    $p=Start-Process -FilePath (Join-Path $dir 'Linea.exe') -WindowStyle Hidden -PassThru
    if(!$p.WaitForExit(150000)){throw "Timeout: $name"}
    $result=[IO.File]::ReadAllText($report)
    $pass=if($name -eq 'Smoke'){$result.StartsWith('["Linea",true,') -and $result.EndsWith(',true]')}else{$result.TrimEnd().EndsWith('PASS')}
    if(!$pass -or $p.ExitCode -ne 0){throw "Failed: $name. Review $report"}
    Write-Output "PASS $name"
}
Push-Location -LiteralPath $root
try{
    $sets=if($Suite -eq 'All'){'Smoke','Storage','Fullscreen','Wave','Clips','MKV','Library','AI','Web'}else{@($Suite)}
    foreach($name in $sets){
        & "$PSScriptRoot\build.ps1" -Mode $name
        if($name -in @('Wave','AI','Clips','Library','Web') -and !(Test-Path -LiteralPath 'build\tests\coast.mp4')){
            Invoke-Fixture 'tests\fixtures\sample.py'
        }
        if($name -eq 'Wave'){Invoke-Fixture 'tests\fixtures\long-wave.py'}
        if($name -eq 'MKV'){Invoke-Fixture 'tests\fixtures\matroska.py'}
        if($name -eq 'AI'){
            $prevCache=$env:LINEA_CACHE
            try{
                $env:LINEA_CACHE=Join-Path $dir 'test-cache'
                $sample=Join-Path $dir 'engine\coast.wav'
                & $python -B -I -X utf8 tests\fixtures\seed.py $sample
                if($LASTEXITCODE -ne 0){throw 'Cannot prepare sample transcription.'}
            }finally{$env:LINEA_CACHE=$prevCache}
        }
        if($name -eq 'Web'){
            foreach($test in 'test','markers','history','sliding','full','peek','unified','shuttle'){
                & node "tests\web\$test.cjs"
                if($LASTEXITCODE -ne 0){throw "Failed: $test"}
            }
        }else{
            Start-HostTest $name
            if($name -eq 'Clips'){Invoke-Fixture 'tests\engine\verify_clips.py'}
            if($name -eq 'MKV'){Invoke-Fixture 'tests\engine\verify_tracks.py'}
        }
    }
}finally{Pop-Location}
