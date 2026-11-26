<?php

namespace App\Modules\Media\Actions;

use App\Platform\Audit\Audit;
use App\Platform\Media\StoreImage;
use App\Platform\Media\Upload;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;

class StoreUpload
{
    public function __construct(private StoreImage $images) {}

    public function handle(UploadedFile $file, string $purpose, Model $uploader): Upload
    {
        $upload = $this->images->handle($file, $purpose, $uploader);

        // Staff uploads are audited; customer uploads are not (high volume, low risk).
        if (class_basename($uploader) === 'Staff') {
            Audit::record('upload.created', $upload, null, ['path' => $upload->path, 'purpose' => $purpose]);
        }

        return $upload;
    }
}
