# [合租分房](https://rent-split.sectools.tw/)

每個人私下寫出每間房願意付多少，算出誰住哪間、各付多少。取整前保證沒有人會想換房，也沒有人付得比自己的出價多。

[操作指南與限制](guide.html)

- `engine.js`：分配、無羨慕房租、取整、差額補平、邀請與回覆連結格式。瀏覽器與 Node 共用，沒有相依套件。
- `plan.js`：依房間數、坪數與標籤畫出平面示意圖。
- `app.js`：出價表、傳手機輪流填、遠端邀請、結果與對照表。

房租採 maximin 無羨慕解，方法出自 Gal、Mash、Procaccia、Zick，[Which Is the Fairest (Rent Division) of Them All?](https://doi.org/10.1145/3131361)。分配先求總出價最高，再用差分限制的最長路徑直接算出房租，不需要線性規劃套件。出現負房租時會先試著改成全部不低於零，做不到才保留並提示。

資料存在訪客的瀏覽器。邀請與回覆放在網址片段，只有編碼、沒有加密。

## 測試

```sh
node --test tests/*.test.cjs
python3 -m http.server 8080 --bind 127.0.0.1
PW_CHANNEL=chrome node tests/journey.cjs
```

第三行需要先安裝 Playwright。GitHub Actions 驗證後發布靜態檔案。

程式碼以 [MIT License](LICENSE) 釋出。`assets/work-sans.woff2` 字型依 SIL Open Font License 使用，授權檔在 `assets/work-license.txt`，不在 MIT 範圍內。
