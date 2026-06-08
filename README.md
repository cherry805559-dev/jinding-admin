# 金鼎盛訂單後台

這個資料夾是獨立後台網站，可上傳到新的 GitHub repository。

建議 repository 名稱：

```txt
jinding-admin
```

GitHub Pages 自訂網域建議：

```txt
admin.jinding.tw
```

上傳時請把以下檔案放在 repository 最外層：

- `index.html`
- `admin.css`
- `admin.js`
- `config.js`

之後後台網址會是：

```txt
https://admin.jinding.tw
```

訂單資料庫使用 Supabase。正式使用前，請把 Supabase 設定填入 `config.js`。
