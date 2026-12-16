ALTER TABLE `resources` ADD `ai_kind` text;--> statement-breakpoint
CREATE INDEX `resources_owner_ai_kind_idx` ON `resources` (`owner_id`,`ai_kind`);
--> statement-breakpoint
-- Preserve completed work without another model call. Only previously unsaved reports are created.
WITH legacy AS (
 SELECT * FROM ai_runs
 WHERE status = 'completed' AND kind IN ('debate', 'analysis')
 AND generated_resource_id IS NULL
 AND json_valid(result) AND json_valid(sources) AND json_valid(turns)
)
INSERT OR IGNORE INTO resources
 (id, owner_id, title, type, category, ai_kind, tags, content, notes, summary, created_at, updated_at)
SELECT 'ai-' || legacy.id, legacy.owner_id,
 substr(CASE WHEN legacy.kind = 'debate'
 THEN COALESCE(NULLIF(json_extract(legacy.result, '$.title'), ''), 'AI 토론: ' || COALESCE(json_extract(legacy.sources, '$[0].title'), '선택한 자료'))
 ELSE '충돌·공백 분석: ' || COALESCE(json_extract(legacy.sources, '$[0].title'), '선택한 자료') END, 1, 180),
 'note', '학습 · 리서치', legacy.kind,
 json_array(CASE WHEN legacy.kind = 'debate' THEN 'AI 토론' ELSE 'AI 분석' END),
 CASE WHEN legacy.kind = 'debate' THEN COALESCE((SELECT group_concat('## ' || CASE json_extract(turn.value, '$.role') WHEN 'expert' THEN '전문가' WHEN 'critic' THEN '비판자' WHEN 'creator' THEN '창작자' WHEN 'conclusion' THEN '최종 결론' ELSE '토론 발언' END || char(10) || char(10) || COALESCE(json_extract(turn.value, '$.body'), '') || char(10) || char(10) || '── 원문 근거 ──' || char(10) || COALESCE((SELECT group_concat('[' || COALESCE((SELECT json_extract(src.value, '$.title') FROM json_each(legacy.sources) src WHERE json_extract(src.value, '$.id') = json_extract(ev.value, '$.sourceId')), '원문 자료') || ']' || char(10) || '“' || json_extract(ev.value, '$.quote') || '”', char(10) || char(10)) FROM json_each(json_extract(turn.value, '$.evidence')) ev), ''), char(10) || char(10)) FROM json_each(legacy.turns) turn), json_extract(legacy.result, '$.body'), '') ELSE COALESCE(json_extract(legacy.result, '$.summary'), '') || char(10) || char(10) || COALESCE((SELECT group_concat('## ' || CASE json_extract(finding.value, '$.type') WHEN 'contradiction' THEN '충돌' WHEN 'gap' THEN '공백' ELSE '연관' END || ' 후보: ' || COALESCE(json_extract(finding.value, '$.title'), '') || char(10) || char(10) || COALESCE(json_extract(finding.value, '$.explanation'), '') || char(10) || '다음으로 확인할 질문: ' || COALESCE(json_extract(finding.value, '$.question'), '') || char(10) || char(10) || '── 원문 근거 ──' || char(10) || COALESCE((SELECT group_concat('[' || COALESCE((SELECT json_extract(src.value, '$.title') FROM json_each(legacy.sources) src WHERE json_extract(src.value, '$.id') = json_extract(ev.value, '$.sourceId')), '원문 자료') || ']' || char(10) || '“' || json_extract(ev.value, '$.quote') || '”', char(10) || char(10)) FROM json_each(json_extract(finding.value, '$.evidence')) ev), ''), char(10) || char(10)) FROM json_each(json_extract(legacy.result, '$.findings')) finding), '선택한 자료에서 근거가 충분한 항목을 찾지 못했어요.') END
 || char(10) || char(10) || 'AI가 제안한 분석입니다. 원문과 함께 검토하세요.',
 legacy.prompt, substr(replace(COALESCE(json_extract(legacy.result, '$.body'), json_extract(legacy.result, '$.summary'), ''), char(10), ' '), 1, 180),
 legacy.created_at, legacy.updated_at FROM legacy;
--> statement-breakpoint
UPDATE ai_runs SET generated_resource_id = 'ai-' || id
WHERE status = 'completed' AND kind IN ('debate', 'analysis') AND generated_resource_id IS NULL
AND EXISTS (SELECT 1 FROM resources WHERE resources.id = 'ai-' || ai_runs.id
 AND resources.owner_id = ai_runs.owner_id AND resources.ai_kind = ai_runs.kind);
--> statement-breakpoint
-- Existing fusion notes keep their content, subject, timestamps and deletion state.
UPDATE resources SET ai_kind = (SELECT kind FROM ai_runs
 WHERE ai_runs.generated_resource_id = resources.id AND ai_runs.owner_id = resources.owner_id AND ai_runs.status = 'completed')
WHERE EXISTS (SELECT 1 FROM ai_runs WHERE ai_runs.generated_resource_id = resources.id
 AND ai_runs.owner_id = resources.owner_id AND ai_runs.status = 'completed' AND ai_runs.kind IN ('fusion', 'debate', 'analysis'));
