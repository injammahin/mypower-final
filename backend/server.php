<?php

// Used by "composer start": the development server, with OPcache on.
chdir(__DIR__.'/public');

return require __DIR__.'/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php';
