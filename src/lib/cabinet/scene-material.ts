// "Coming soon" — чиста функція, витягнута з film-page-data.ts (комітом
// 94326a3): сцена без РЕАЛЬНОГО матеріалу (не лише порожні scene_blocks-
// плейсхолдери відео/скрипт/практика/завдання/вокабуляр, що адмінка
// створює для КОЖНОЇ сцени одразу, незалежно від того, чи щось туди
// реально додали). Спільна для film-page-data.ts/library-data.ts/
// home-data.ts (задача-виправлення "B": "coming-soon scenes are never
// targets, in all three places" — щоб "Продовжити"/"Почати" ніде не
// міг націлитись на сцену, яку студент фізично не може відкрити/здати).
import { contentBlockHasRenderableContent } from "@/lib/exercises/task-visibility";
import {
  resolveTaskSceneId,
  type AttributableTask,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";

export type SceneMaterialRecord = {
  id: string;
  video_url: string | null;
  dialogue: unknown[] | null;
};

export type ContentBlockMaterialRecord = {
  id: string;
  scene_id: string;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  dialogue: unknown[] | null;
};

export type SceneLinkRecord = {
  scene_id: string;
  content_block_id: string | null;
};

// Повертає множину scene.id, що мають реальний матеріал — відео,
// реплік(у) діалогу, будь-яке завдання (гарадоване чи ні — isGradableTaskType
// тут НЕ застосовується навмисно, "coming soon" означає буквально "нема
// нічого студенту показати", а не "нема гарадованих вправ"), ВИДИМИЙ
// task_group (сценовий завжди, прикріплений до content-блоку — лише коли
// блок видимий, visibleContentBlockIds), content-блок із РЕАЛЬНИМ вмістом
// (contentBlockHasRenderableContent), чи реальне посилання-практика
// (фіксоване чи всередині блоку типу 'links').
export function computeScenesWithMaterial(input: {
  scenes: SceneMaterialRecord[];
  allTasks: AttributableTask[];
  taskGroups: AttributableTaskGroup[];
  contentBlocks: ContentBlockMaterialRecord[];
  sceneLinks: SceneLinkRecord[];
  taskGroupsById: Map<string, AttributableTaskGroup>;
  contentBlocksById: Map<string, AttributableContentBlock>;
  visibleContentBlockIds: Set<string>;
}): Set<string> {
  const { scenes, allTasks, taskGroups, contentBlocks, sceneLinks, taskGroupsById, contentBlocksById, visibleContentBlockIds } =
    input;

  const linksByContentBlockId = new Map<string, SceneLinkRecord[]>();
  const fixedLinkScenes = new Set<string>();
  for (const link of sceneLinks) {
    if (link.content_block_id) {
      const list = linksByContentBlockId.get(link.content_block_id) ?? [];
      list.push(link);
      linksByContentBlockId.set(link.content_block_id, list);
    } else {
      fixedLinkScenes.add(link.scene_id);
    }
  }

  const contentBlockScenesWithContent = new Set(
    contentBlocks
      .filter((b) =>
        contentBlockHasRenderableContent({
          content_type: b.content_type,
          content_text: b.content_text,
          media_url: b.media_url,
          dialogue: b.dialogue,
          links: linksByContentBlockId.get(b.id) ?? [],
        })
      )
      .map((b) => b.scene_id)
  );

  const taskGroupScenes = new Set<string>();
  for (const group of taskGroups) {
    if (group.scene_id) {
      taskGroupScenes.add(group.scene_id);
    } else if (group.scene_content_block_id && visibleContentBlockIds.has(group.scene_content_block_id)) {
      const sceneId = contentBlocksById.get(group.scene_content_block_id)?.scene_id;
      if (sceneId) taskGroupScenes.add(sceneId);
    }
  }

  const anyTaskSceneIds = new Set<string>();
  for (const task of allTasks) {
    const sceneId = resolveTaskSceneId(task, taskGroupsById, contentBlocksById, visibleContentBlockIds);
    if (sceneId) anyTaskSceneIds.add(sceneId);
  }

  const result = new Set<string>();
  for (const scene of scenes) {
    const hasDialogue = Array.isArray(scene.dialogue) && scene.dialogue.length > 0;
    const hasMaterial =
      !!scene.video_url ||
      hasDialogue ||
      contentBlockScenesWithContent.has(scene.id) ||
      fixedLinkScenes.has(scene.id) ||
      taskGroupScenes.has(scene.id) ||
      anyTaskSceneIds.has(scene.id);
    if (hasMaterial) result.add(scene.id);
  }
  return result;
}
