# Synthetic registrar view, no uploaded images or student data.
Add-Type -AssemblyName System.Drawing
$dir=Join-Path $env:TEMP 'gpaway-ocr-fixtures'
New-Item -ItemType Directory -Force $dir | Out-Null
foreach($sample in @(@('normal',1,0,0,100),@('small',0.52,0,0,100),@('high',1.7,0,0,100),@('jpeg',1,0,0,32),@('skew',1,3,0,100),@('night',1,0,1,100),@('hard',0.6,-4,1,28))){
 $name,$scale,$angle,$dark,$quality=$sample
 $b=[Drawing.Bitmap]::new([int](780*$scale),[int](390*$scale))
 $g=[Drawing.Graphics]::FromImage($b)
 $g.ScaleTransform($scale,$scale)
 $g.TranslateTransform(390,195)
 $g.RotateTransform($angle)
 $g.TranslateTransform(-390,-195)
 $g.Clear($(if($dark){[Drawing.Color]::FromArgb(32,32,36)}else{[Drawing.Color]::White}))
 $ink=if($dark){[Drawing.Brushes]::White}else{[Drawing.Brushes]::Black}
 $header=[Drawing.Font]::new('Arial',16)
 $body=[Drawing.Font]::new('Arial',24)
 $g.DrawString('Student Portal   /   Academic History',$header,$ink,55,38)
 $g.DrawLine([Drawing.Pens]::Gray,55,86,710,86)
 $g.DrawString('Course Code                          Grade',$header,$ink,55,100)
 $i=0
 foreach($row in 'ECON 1020,A','MATH 2400,B+','FIN 3310,C','ACCT 2200,F'){
   $code,$letter=$row.Split(',')
   $g.DrawString($code,$body,$ink,55,145+48*$i)
   $g.DrawString($letter,$body,$ink,380,145+48*$i)
   $i++
 }
 $codec=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|Where-Object MimeType -eq 'image/jpeg'
 $params=[Drawing.Imaging.EncoderParameters]::new(1)
 $params.Param[0]=[Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]$quality)
 $stream=[IO.MemoryStream]::new()
 $b.Save($stream,$codec,$params)
 $stream.Position=0
 $copy=[Drawing.Bitmap]::new($stream)
 $copy.Save((Join-Path $dir "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
 foreach($obj in $copy,$stream,$params,$body,$header,$g,$b){$obj.Dispose()}
}
node scripts/ai-ocr-check.cjs
