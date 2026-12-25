-- 撮影用の行。画面から作れない記録（AIの利用量・処理の履歴・資料から取り出したナレッジ）を見本の案件に入れる。
-- 使い方: psql … < demo-rows.sql（seed:demo と demo-data.mjs のあと。検証用のDBだけで使う）
\set ON_ERROR_STOP on
select id as p, organization_id as o from projects where name='発注業務DX' order by created_at desc limit 1 \gset
update projects set description=trim(replace(description,'[demo-seed]','')) where id=:'p';
insert into "KnowledgeDocument"(id,"projectId",title,summary,"contentText","sourceType","mimeType","createdAt","updatedAt") values(:'p'||'-d1',:'p','発注業務マニュアル.pdf','発注の手順と、発注点を下回ったときの判断方法をまとめた文書。発注量は担当者が前年実績から計算している。','発注の手順と、発注点を下回ったときの判断方法をまとめた文書。発注量は担当者が前年実績から計算している。','UPLOAD','application/pdf',now()-interval '10 days',now());
insert into "KnowledgeDocument"(id,"projectId",title,summary,"contentText","sourceType","mimeType","createdAt","updatedAt") values(:'p'||'-d2',:'p','購買部ヒアリング議事録.docx','佐藤さんへの聞き取り。在庫の目視転記で月3〜5件の数え間違いが起きている。','佐藤さんへの聞き取り。在庫の目視転記で月3〜5件の数え間違いが起きている。','UPLOAD','application/pdf',now()-interval '8 days',now());
insert into "KnowledgeDocument"(id,"projectId",title,summary,"contentText","sourceType","mimeType","createdAt","updatedAt") values(:'p'||'-d3',:'p','在庫データ項目定義書.xlsx','未来ERPから夜間に連携する在庫データの項目一覧。有効在庫と引当済み数を含む。','未来ERPから夜間に連携する在庫データの項目一覧。有効在庫と引当済み数を含む。','UPLOAD','application/pdf',now()-interval '6 days',now());
insert into "KnowledgeDocument"(id,"projectId",title,summary,"contentText","sourceType","mimeType","createdAt","updatedAt") values(:'p'||'-d4',:'p','仕入先EDI対応調査.xlsx','仕入先12社のEDI対応状況。8社が対応可、4社はFAXを継続する。','仕入先12社のEDI対応状況。8社が対応可、4社はFAXを継続する。','UPLOAD','application/pdf',now()-interval '4 days',now());
insert into "KnowledgeDocument"(id,"projectId",title,summary,"contentText","sourceType","mimeType","createdAt","updatedAt") values(:'p'||'-d5',:'p','発注DX週次定例 第4回.txt','在庫連携は夜間バッチで設計を進める。トライアルは主要5品目に限定する。','在庫連携は夜間バッチで設計を進める。トライアルは主要5品目に限定する。','UPLOAD','application/pdf',now()-interval '2 days',now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n0',:'p','ENTITY','CONCEPT','発注業務','発注業務','仕入先へ商品の納入を依頼する業務','#2563eb',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n1',:'p','ENTITY','TERM','有効在庫','有効在庫','実在庫から引当済みの数を引いた数','#0d9488',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n2',:'p','ENTITY','TERM','発注点','発注点','この数を下回ったら発注する在庫数','#0d9488',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n3',:'p','ENTITY','SYSTEM','未来ERP','未来erp','在庫と発注を管理する新しい基幹システム','#7c3aed',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n4',:'p','ENTITY','SYSTEM','基幹システム','基幹システム','現在の在庫照会に使うシステム','#7c3aed',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n5',:'p','ENTITY','SYSTEM','EDI','edi','発注データを電子で送る仕組み','#7c3aed',1,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n6',:'p','ENTITY','ORG','購買部','購買部','発注を担当する部署','#ea580c',3,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n7',:'p','ENTITY','ORG','倉庫','倉庫','入荷と検収を担当する部署','#ea580c',0,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n8',:'p','ENTITY','PERSON','佐藤 美咲','佐藤 美咲','購買部。発注業務の担当者','#db2777',1,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n9',:'p','ENTITY','ORG','仕入先','仕入先','原材料・資材を供給する取引先','#ea580c',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n10',:'p','TAG',null,'転記ミス','転記ミス','在庫数をExcelへ書き写すときの誤り','#dc2626',1,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n11',:'p','TAG',null,'FAX','fax','現在の発注書の送付方法','#dc2626',2,now());
insert into "KnowledgeNode"(id,"projectId",type,"entityKind",label,"normalizedLabel",description,color,"mentionCount","updatedAt") values(:'p'||'-n12',:'p','TAG',null,'夜間連携','夜間連携','在庫データを毎晩取り込む方式','#65a30d',2,now());
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m0',:'p',:'p'||'-d1',:'p'||'-n0',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m1',:'p',:'p'||'-d1',:'p'||'-n1',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m2',:'p',:'p'||'-d1',:'p'||'-n2',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m4',:'p',:'p'||'-d1',:'p'||'-n4',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m6',:'p',:'p'||'-d1',:'p'||'-n6',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m9',:'p',:'p'||'-d1',:'p'||'-n9',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d1-m11',:'p',:'p'||'-d1',:'p'||'-n11',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d2-m0',:'p',:'p'||'-d2',:'p'||'-n0',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d2-m8',:'p',:'p'||'-d2',:'p'||'-n8',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d2-m6',:'p',:'p'||'-d2',:'p'||'-n6',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d2-m10',:'p',:'p'||'-d2',:'p'||'-n10',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d2-m4',:'p',:'p'||'-d2',:'p'||'-n4',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d3-m1',:'p',:'p'||'-d3',:'p'||'-n1',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d3-m3',:'p',:'p'||'-d3',:'p'||'-n3',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d3-m12',:'p',:'p'||'-d3',:'p'||'-n12',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d4-m9',:'p',:'p'||'-d4',:'p'||'-n9',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d4-m5',:'p',:'p'||'-d4',:'p'||'-n5',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d4-m11',:'p',:'p'||'-d4',:'p'||'-n11',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d5-m3',:'p',:'p'||'-d5',:'p'||'-n3',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d5-m12',:'p',:'p'||'-d5',:'p'||'-n12',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d5-m2',:'p',:'p'||'-d5',:'p'||'-n2',0.8);
insert into "KnowledgeMention"(id,"projectId","documentId","nodeId",relevance) values(:'p'||'-d5-m6',:'p',:'p'||'-d5',:'p'||'-n6',0.8);
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r0',:'p',:'p'||'-n6',:'p'||'-n0','担当する',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r1',:'p',:'p'||'-n8',:'p'||'-n6','所属する',0.9,:'p'||'-d2');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r2',:'p',:'p'||'-n0',:'p'||'-n2','判断に使う',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r3',:'p',:'p'||'-n2',:'p'||'-n1','比べる',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r4',:'p',:'p'||'-n4',:'p'||'-n1','保持する',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r5',:'p',:'p'||'-n3',:'p'||'-n1','夜間に連携する',0.9,:'p'||'-d3');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r6',:'p',:'p'||'-n10',:'p'||'-n0','発生している',0.9,:'p'||'-d2');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r7',:'p',:'p'||'-n11',:'p'||'-n9','発注書を送る',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r8',:'p',:'p'||'-n5',:'p'||'-n9','発注を送る',0.9,:'p'||'-d4');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r9',:'p',:'p'||'-n7',:'p'||'-n1','実地で確かめる',0.9,:'p'||'-d1');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r10',:'p',:'p'||'-n0',:'p'||'-n5','切り替える',0.9,:'p'||'-d5');
insert into "KnowledgeRelation"(id,"projectId","fromNodeId","toNodeId",label,confidence,"sourceDocumentId") values(:'p'||'-r11',:'p',:'p'||'-n12',:'p'||'-n3','取り込む',0.9,:'p'||'-d3');
insert into llm_usage_logs(id,project_id,organization_id,area,model,input_tokens,output_tokens,cache_read_input_tokens,created_at)
select :'p'||'-u'||d||'-'||i, :'p', :'o', area::"LlmUsageArea", model, (inp*(0.6+((d*7+i*3)%9)/10.0))::int, (outp*(0.6+((d*5+i)%9)/10.0))::int, 0, now()-make_interval(days=>d, hours=>i)
from generate_series(0,29) d, (values
 (1,'KNOWLEDGE_EXTRACTION','claude-haiku-4-5',42000,6000),(2,'MERMAID_FLOW','claude-sonnet-4-6',9000,3200),(3,'KPI','claude-sonnet-4-6',5200,1500),
 (4,'ISSUE_SUGGEST','claude-sonnet-4-6',4800,1200),(5,'RAG','claude-sonnet-4-6',12000,900)) as v(i,area,model,inp,outp)
where (d*3+i)%4 <> 0;
insert into background_jobs(id,project_id,type,status,progress,attempts,error,created_at,updated_at,started_at,finished_at)
select gen_random_uuid(), :'p', type, status::"BackgroundJobStatus", progress, 1, err, now()-ago, now(), now()-ago+interval '2 seconds', case when status in ('SUCCEEDED','FAILED') then now()-ago+took end
from (values
 ('KG_INGEST_FILE','RUNNING',60,null,interval '1 minute',interval '0'),
 ('AI_KPI','SUCCEEDED',100,null,interval '25 minutes',interval '41 seconds'),
 ('KG_INGEST_FILE','SUCCEEDED',100,null,interval '3 hours',interval '96 seconds'),
 ('AI_MERMAID_FLOW','SUCCEEDED',100,null,interval '5 hours',interval '28 seconds'),
 ('AI_RAG_SUMMARIZE','SUCCEEDED',100,null,interval '1 day',interval '12 seconds'),
 ('KG_INGEST_FILE','FAILED',20,'ファイルにパスワードがかかっているため、文字を読み取れませんでした',interval '1 day 2 hours',interval '9 seconds'),
 ('AI_ISSUE_SUGGEST','SUCCEEDED',100,null,interval '2 days',interval '19 seconds')) as v(type,status,progress,err,ago,took);

-- チャット履歴・リソース履歴（連携先から届いた記録）
insert into ipro_activity_rooms(id,project_id,platform,external_room_id,name,updated_at) values(gen_random_uuid(),:'p','slack','C-ORDER','発注DX 進行',now()),(gen_random_uuid(),:'p','line','L-SOKO','倉庫グループ',now());
insert into ipro_activity_messages(id,project_id,activity_room_id,platform,external_room_id,external_message_id,author_id,author_name,content,sent_at,received_event_id,updated_at) select gen_random_uuid(),:'p',id,'slack','C-ORDER','m0','a0','佐藤 美咲','小麦粉の在庫数が台帳と2袋ずれていました。昨日の転記ミスだと思います。',now()-interval '26 hours','e0',now() from ipro_activity_rooms where project_id=:'p' and external_room_id='C-ORDER';
insert into ipro_activity_documents(id,project_id,source,source_ref,platform,room_id,room_name,author_id,author_name,title,content,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','chat','slack:C-ORDER:m0','slack','C-ORDER','発注DX 進行','a0','佐藤 美咲','発注DX 進行','小麦粉の在庫数が台帳と2袋ずれていました。昨日の転記ミスだと思います。',now()-interval '26 hours','e0',now());
insert into ipro_activity_messages(id,project_id,activity_room_id,platform,external_room_id,external_message_id,author_id,author_name,content,sent_at,received_event_id,updated_at) select gen_random_uuid(),:'p',id,'slack','C-ORDER','m1','a1','高橋 健','ありがとうございます。GAPの「転記ミス」の件数に追加します。',now()-interval '25 hours 50 minutes','e1',now() from ipro_activity_rooms where project_id=:'p' and external_room_id='C-ORDER';
insert into ipro_activity_documents(id,project_id,source,source_ref,platform,room_id,room_name,author_id,author_name,title,content,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','chat','slack:C-ORDER:m1','slack','C-ORDER','発注DX 進行','a1','高橋 健','発注DX 進行','ありがとうございます。GAPの「転記ミス」の件数に追加します。',now()-interval '25 hours 50 minutes','e1',now());
insert into ipro_activity_messages(id,project_id,activity_room_id,platform,external_room_id,external_message_id,author_id,author_name,content,sent_at,received_event_id,updated_at) select gen_random_uuid(),:'p',id,'slack','C-ORDER','m2','a2','山本 玲奈','在庫データの項目定義書を共有ドライブに置きました。ご確認をお願いします。',now()-interval '5 hours','e2',now() from ipro_activity_rooms where project_id=:'p' and external_room_id='C-ORDER';
insert into ipro_activity_documents(id,project_id,source,source_ref,platform,room_id,room_name,author_id,author_name,title,content,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','chat','slack:C-ORDER:m2','slack','C-ORDER','発注DX 進行','a2','山本 玲奈','発注DX 進行','在庫データの項目定義書を共有ドライブに置きました。ご確認をお願いします。',now()-interval '5 hours','e2',now());
insert into ipro_activity_messages(id,project_id,activity_room_id,platform,external_room_id,external_message_id,author_id,author_name,content,sent_at,received_event_id,updated_at) select gen_random_uuid(),:'p',id,'slack','C-ORDER','m3','a3','田中 誠','承認の金額は10万円以上でお願いします。',now()-interval '3 hours','e3',now() from ipro_activity_rooms where project_id=:'p' and external_room_id='C-ORDER';
insert into ipro_activity_documents(id,project_id,source,source_ref,platform,room_id,room_name,author_id,author_name,title,content,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','chat','slack:C-ORDER:m3','slack','C-ORDER','発注DX 進行','a3','田中 誠','発注DX 進行','承認の金額は10万円以上でお願いします。',now()-interval '3 hours','e3',now());
insert into ipro_activity_messages(id,project_id,activity_room_id,platform,external_room_id,external_message_id,author_id,author_name,content,sent_at,received_event_id,updated_at) select gen_random_uuid(),:'p',id,'line','L-SOKO','m4','a4','倉庫 伊藤','今日の入荷は8件です。包装フィルムが1箱足りません。',now()-interval '2 hours','e4',now() from ipro_activity_rooms where project_id=:'p' and external_room_id='L-SOKO';
insert into ipro_activity_documents(id,project_id,source,source_ref,platform,room_id,room_name,author_id,author_name,title,content,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','chat','line:L-SOKO:m4','line','L-SOKO','倉庫グループ','a4','倉庫 伊藤','倉庫グループ','今日の入荷は8件です。包装フィルムが1箱足りません。',now()-interval '2 hours','e4',now());
insert into ipro_activity_documents(id,project_id,source,source_ref,title,content,has_media,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','document','r0','在庫データ項目定義書.xlsx','未来ERPから夜間に連携する在庫データの項目一覧。有効在庫、引当済み数、更新日時を含む。',false,now()-interval '5 hours','re0',now());
insert into ipro_activity_documents(id,project_id,source,source_ref,title,content,has_media,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','recording','r1','発注DX週次定例 第4回の録画','在庫連携は夜間バッチで進める。トライアルは主要5品目に限定する。仕入先12社のうち8社がEDIに対応できる。',true,now()-interval '3 days','re1',now());
insert into ipro_activity_documents(id,project_id,source,source_ref,title,content,has_media,occurred_at,event_id,updated_at) values(gen_random_uuid(),:'p','document','r2','仕入先EDI対応調査.xlsx','仕入先12社の対応状況。対応可が8社、FAXの継続が4社。',false,now()-interval '2 days','re2',now());

-- ナレッジ取り込みの履歴
insert into "IngestionBatch"(id,"projectId",name,status,"totalFiles","succeededFiles","failedFiles","pendingFiles","createdAt","updatedAt","startedAt","finishedAt") values
 (:'p'||'-b1',:'p','現状調査の資料','SUCCEEDED',3,3,0,0,now()-interval '9 days',now(),now()-interval '9 days',now()-interval '9 days'+interval '4 minutes'),
 (:'p'||'-b2',:'p','仕入先・連携の資料','PARTIAL',3,2,1,0,now()-interval '1 day 2 hours',now(),now()-interval '1 day 2 hours',now()-interval '1 day 2 hours'+interval '3 minutes');
insert into "IngestionFile"(id,"batchId","projectId","sourceType",filename,"mimeType",size,status,step,progress,attempts,error,"updatedAt")
select :'p'||'-f'||i, :'p'||'-'||b, :'p','UPLOAD',f,'application/pdf',size,st::"IngestionFileStatus",step,pr,1,err,now()
from (values
 (1,'b1','発注業務マニュアル.pdf',820000,'SUCCEEDED','完了',100,null),(2,'b1','購買部ヒアリング議事録.docx',64000,'SUCCEEDED','完了',100,null),(3,'b1','発注DX週次定例 第4回.txt',9000,'SUCCEEDED','完了',100,null),
 (4,'b2','在庫データ項目定義書.xlsx',41000,'SUCCEEDED','完了',100,null),(5,'b2','仕入先EDI対応調査.xlsx',37000,'SUCCEEDED','完了',100,null),
 (6,'b2','取引基本契約書.pdf',510000,'FAILED','文字の読み取り',20,'ファイルにパスワードがかかっているため、文字を読み取れませんでした')) as v(i,b,f,size,st,step,pr,err);
