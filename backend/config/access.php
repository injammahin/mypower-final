<?php

/*
| Every menu of the admin panel and what a role may do in it. The role editor and the menu are both built from this
| list, and every request is checked against it. A permission is written as "module.action".
*/
$crud = ['view' => 'See', 'create' => 'Add', 'update' => 'Edit', 'delete' => 'Delete'];

return [
    'groups' => [
        'Sales' => [
            'orders' => ['Orders', 'Orders, payments and delivery', ['view' => 'See', 'update' => 'Move forward and record payments', 'cancel' => 'Cancel, return and refund']],
            'requests' => ['Messages & EMI', 'Messages, battery requests and EMI', ['view' => 'See', 'update' => 'Answer and add', 'delete' => 'Delete']],
            'warranty' => ['Warranty', 'Registrations and claims', ['view' => 'See', 'update' => 'Decide', 'delete' => 'Delete']],
            'customers' => ['Customers', 'Everyone who ordered or signed up', ['view' => 'See', 'update' => 'Block, unblock and reset passwords']],
            'reviews' => ['Reviews', 'Customer reviews', ['view' => 'See', 'update' => 'Approve or reject', 'delete' => 'Delete']],
        ],
        'Catalogue' => [
            'products' => ['Products', 'Products, photos and prices', $crud],
            'categories' => ['Categories', 'Shop categories and companies', $crud],
            'brands' => ['Brands', 'Brands and logos', $crud],
            'inventory' => ['Stock', 'Units in each branch', ['view' => 'See', 'update' => 'Receive, correct and transfer']],
        ],
        'Website' => [
            'home' => ['Home page', 'Top of the page and its sections', ['view' => 'See', 'update' => 'Edit']],
            'banners' => ['Banners', 'Wide banners on the home page', $crud],
            'pages' => ['Pages', 'Policies and other text pages', $crud],
            'faqs' => ['FAQs', 'Questions and answers', $crud],
            'texts' => ['Website words', 'Every sentence on the website', ['view' => 'See', 'update' => 'Edit']],
            'menus' => ['Menus', 'Header and footer links', ['view' => 'See', 'update' => 'Edit']],
            'media' => ['Photos', 'Logo, site photos and uploads', ['view' => 'See', 'create' => 'Upload and change', 'delete' => 'Delete']],
            'seo' => ['Google & SEO', 'What search engines show', ['view' => 'See', 'update' => 'Edit']],
        ],
        'Marketing' => [
            'coupons' => ['Coupons', 'Discount codes', $crud],
            'reports' => ['Reports', 'Sales and performance', ['view' => 'See']],
        ],
        'Company' => [
            'branches' => ['Branches', 'Shops and offices', $crud],
            'staff' => ['Team', 'People who use this panel', $crud],
            'roles' => ['Roles', 'What each role can open and change', $crud],
            'settings' => ['Settings', 'Contact, fees, payment and EMI', ['view' => 'See', 'update' => 'Edit']],
            'audit' => ['Activity log', 'Who changed what', ['view' => 'See']],
        ],
    ],
];
