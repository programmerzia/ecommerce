<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Filesystem Disk
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default filesystem disk that should be used
    | by the framework. The "local" disk, as well as a variety of cloud
    | based disks are available to your application for file storage.
    |
    */

    'default' => env('FILESYSTEM_DISK', 'local'),

    /*
    |--------------------------------------------------------------------------
    | Filesystem Disks
    |--------------------------------------------------------------------------
    |
    | Below you may configure as many filesystem disks as necessary, and you
    | may even configure multiple disks for the same driver. Examples for
    | most supported storage drivers are configured here for reference.
    |
    | Supported drivers: "local", "ftp", "sftp", "s3"
    |
    */

    'disks' => [

        'local' => [
            'driver' => 'local',
            'root' => storage_path('app/private'),
            'serve' => true,
            'throw' => false,
            'report' => false,
        ],

        'public' => [
            'driver' => 'local',
            'root' => storage_path('app/public'),
            'url' => rtrim(env('APP_URL', 'http://localhost'), '/').'/storage',
            'visibility' => 'public',
            'throw' => false,
            'report' => false,
        ],

        // Public media (product, brand, category, banner, review, return images).
        // Local in development; set MEDIA_DISK_DRIVER=s3 and the MEDIA_* keys for object storage.
        'media' => [
            'driver' => env('MEDIA_DISK_DRIVER', 'local'),
            'root' => storage_path('app/public/media'),
            'url' => env('MEDIA_URL', rtrim(env('APP_URL', 'http://localhost'), '/').'/storage/media'),
            'visibility' => 'public',
            'key' => env('MEDIA_AWS_ACCESS_KEY_ID'),
            'secret' => env('MEDIA_AWS_SECRET_ACCESS_KEY'),
            'region' => env('MEDIA_AWS_DEFAULT_REGION'),
            'bucket' => env('MEDIA_AWS_BUCKET'),
            'endpoint' => env('MEDIA_AWS_ENDPOINT'),
            'use_path_style_endpoint' => env('MEDIA_AWS_USE_PATH_STYLE_ENDPOINT', false),
            'throw' => false,
            'report' => false,
        ],

        // Private documents (vendor KYC and similar). Never public: read through Media::temporaryUrl().
        // Set DOCUMENTS_DISK_DRIVER=s3 and the DOCUMENTS_* keys for a private bucket.
        'documents' => [
            'driver' => env('DOCUMENTS_DISK_DRIVER', 'local'),
            'root' => storage_path('app/private/documents'),
            'url' => rtrim(env('APP_URL', 'http://localhost'), '/').'/private-files/documents', // signed-route prefix, not a public URL
            'serve' => true,
            'visibility' => 'private',
            'key' => env('DOCUMENTS_AWS_ACCESS_KEY_ID'),
            'secret' => env('DOCUMENTS_AWS_SECRET_ACCESS_KEY'),
            'region' => env('DOCUMENTS_AWS_DEFAULT_REGION'),
            'bucket' => env('DOCUMENTS_AWS_BUCKET'),
            'endpoint' => env('DOCUMENTS_AWS_ENDPOINT'),
            'use_path_style_endpoint' => env('DOCUMENTS_AWS_USE_PATH_STYLE_ENDPOINT', false),
            'throw' => false,
            'report' => false,
        ],

        's3' => [
            'driver' => 's3',
            'key' => env('AWS_ACCESS_KEY_ID'),
            'secret' => env('AWS_SECRET_ACCESS_KEY'),
            'region' => env('AWS_DEFAULT_REGION'),
            'bucket' => env('AWS_BUCKET'),
            'url' => env('AWS_URL'),
            'endpoint' => env('AWS_ENDPOINT'),
            'use_path_style_endpoint' => env('AWS_USE_PATH_STYLE_ENDPOINT', false),
            'throw' => false,
            'report' => false,
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Symbolic Links
    |--------------------------------------------------------------------------
    |
    | Here you may configure the symbolic links that will be created when the
    | `storage:link` Artisan command is executed. The array keys should be
    | the locations of the links and the values should be their targets.
    |
    */

    'links' => [
        public_path('storage') => storage_path('app/public'),
    ],

];
