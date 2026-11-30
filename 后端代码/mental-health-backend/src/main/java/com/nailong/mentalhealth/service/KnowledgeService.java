package com.nailong.mentalhealth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.nailong.mentalhealth.common.BizException;
import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.Times;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.entity.KnowledgeArticle;
import com.nailong.mentalhealth.entity.KnowledgeCategory;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.KnowledgeArticleMapper;
import com.nailong.mentalhealth.mapper.KnowledgeCategoryMapper;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class KnowledgeService {

    private final KnowledgeCategoryMapper categoryMapper;
    private final KnowledgeArticleMapper articleMapper;
    private final UserMapper userMapper;

    public KnowledgeService(KnowledgeCategoryMapper categoryMapper,
                            KnowledgeArticleMapper articleMapper,
                            UserMapper userMapper) {
        this.categoryMapper = categoryMapper;
        this.articleMapper = articleMapper;
        this.userMapper = userMapper;
    }

    /* ---------------- 分类 ---------------- */

    public List<Map<String, Object>> categoryList() {
        return allCategories().stream().map(this::categoryVO).collect(Collectors.toList());
    }

    /** 分类树：只输出启用的分类，parentId = 0 或找不到父节点的都当顶级 */
    public List<Map<String, Object>> categoryTree() {
        List<Map<String, Object>> nodes = allCategories().stream()
                .filter(c -> !Integer.valueOf(0).equals(c.getStatus()))
                .map(c -> {
                    Map<String, Object> node = categoryVO(c);
                    node.put("children", new ArrayList<Map<String, Object>>());
                    return node;
                })
                .collect(Collectors.toList());

        Map<Long, Map<String, Object>> byId = new HashMap<>();
        for (Map<String, Object> node : nodes) {
            byId.put(((Number) node.get("id")).longValue(), node);
        }

        List<Map<String, Object>> roots = new ArrayList<>();
        for (Map<String, Object> node : nodes) {
            Long parentId = (Long) node.get("parentId");
            Map<String, Object> parent = parentId == null ? null : byId.get(parentId);
            if (parent != null && parent != node) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> children = (List<Map<String, Object>>) parent.get("children");
                children.add(node);
            } else {
                roots.add(node);
            }
        }
        return roots;
    }

    public Map<String, Object> categorySave(Map<String, Object> body) {
        String name = str(body, "categoryName");
        if (name == null) {
            throw new BizException("分类名称不能为空");
        }
        String code = str(body, "categoryCode");
        if (code != null && categoryMapper.selectCount(
                new LambdaQueryWrapper<KnowledgeCategory>().eq(KnowledgeCategory::getCategoryCode, code)) > 0) {
            throw new BizException("分类代码已存在");
        }

        KnowledgeCategory category = new KnowledgeCategory();
        category.setParentId(longVal(body, "parentId", 0L));
        category.setCategoryName(name);
        category.setCategoryCode(code);
        category.setDescription(str(body, "description"));
        category.setSortOrder(intVal(body, "sortOrder", 0));
        category.setStatus(intVal(body, "status", 1));
        categoryMapper.insert(category);
        return categoryVO(categoryMapper.selectById(category.getId()));
    }

    public Map<String, Object> categoryUpdate(Map<String, Object> body) {
        Long id = longVal(body, "id", null);
        KnowledgeCategory category = id == null ? null : categoryMapper.selectById(id);
        if (category == null) {
            throw new BizException("分类不存在");
        }

        Long parentId = longVal(body, "parentId", null);
        // 把 parentId 指向自己或自己的子孙会成环，树就无限递归了
        if (parentId != null && (parentId.equals(id) || isDescendant(parentId, id))) {
            throw new BizException("不能将分类移动到自己的子分类下");
        }
        String code = str(body, "categoryCode");
        if (code != null && categoryMapper.selectCount(
                new LambdaQueryWrapper<KnowledgeCategory>()
                        .eq(KnowledgeCategory::getCategoryCode, code)
                        .ne(KnowledgeCategory::getId, id)) > 0) {
            throw new BizException("分类代码已存在");
        }

        if (parentId != null) {
            category.setParentId(parentId);
        }
        if (str(body, "categoryName") != null) {
            category.setCategoryName(str(body, "categoryName"));
        }
        if (code != null) {
            category.setCategoryCode(code);
        }
        if (body.containsKey("description")) {
            category.setDescription(str(body, "description"));
        }
        if (body.containsKey("sortOrder")) {
            category.setSortOrder(intVal(body, "sortOrder", 0));
        }
        if (body.containsKey("status")) {
            category.setStatus(intVal(body, "status", 1));
        }
        categoryMapper.updateById(category);
        return categoryVO(categoryMapper.selectById(id));
    }

    public void categoryDelete(Long id) {
        KnowledgeCategory category = id == null ? null : categoryMapper.selectById(id);
        if (category == null) {
            throw new BizException("分类不存在");
        }
        if (categoryMapper.selectCount(
                new LambdaQueryWrapper<KnowledgeCategory>().eq(KnowledgeCategory::getParentId, id)) > 0) {
            throw new BizException("该分类下还有子分类，无法删除");
        }
        if (articleMapper.selectCount(
                new LambdaQueryWrapper<KnowledgeArticle>().eq(KnowledgeArticle::getCategoryId, id)) > 0) {
            throw new BizException("该分类下还有文章，无法删除");
        }
        categoryMapper.deleteById(id);
    }

    /* ---------------- 文章 ---------------- */

    public PageResult<Map<String, Object>> articlePage(Query query) {
        LambdaQueryWrapper<KnowledgeArticle> wrapper = new LambdaQueryWrapper<>();
        // 正文是 longtext，列表页用不到，不查出来
        wrapper.select(KnowledgeArticle.class, info -> !"content".equals(info.getColumn()));
        if (query.str("title") != null) {
            wrapper.like(KnowledgeArticle::getTitle, query.str("title"));
        }
        if (query.intVal("categoryId") != null) {
            wrapper.eq(KnowledgeArticle::getCategoryId, query.intVal("categoryId"));
        }
        if (query.intVal("status") != null) {
            wrapper.eq(KnowledgeArticle::getStatus, query.intVal("status"));
        }
        // 已发布的按发布时间排，草稿没有发布时间就退回创建时间
        wrapper.last("ORDER BY COALESCE(published_at, created_at) DESC");

        IPage<KnowledgeArticle> page = articleMapper.selectPage(new Page<>(query.currentPage(), query.size()), wrapper);
        Map<Long, String> categoryNames = allCategories().stream()
                .collect(Collectors.toMap(KnowledgeCategory::getId, KnowledgeCategory::getCategoryName, (a, b) -> a));
        Map<Long, String> authorNames = userNames(page.getRecords().stream()
                .map(KnowledgeArticle::getAuthorId).filter(java.util.Objects::nonNull).toList());

        List<Map<String, Object>> records = page.getRecords().stream()
                .map(a -> articleVO(a, categoryNames, authorNames))
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    public Map<String, Object> articleDetail(String id) {
        KnowledgeArticle article = id == null ? null : articleMapper.selectById(id);
        if (article == null) {
            throw new BizException("文章不存在");
        }
        articleMapper.update(null, new com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper<KnowledgeArticle>()
                .eq(KnowledgeArticle::getId, id)
                .setSql("read_count = read_count + 1"));
        article.setReadCount(article.getReadCount() == null ? 1 : article.getReadCount() + 1);

        Map<String, Object> vo = articleVO(article, categoryNameMap(), userNames(List.of(
                article.getAuthorId() == null ? -1L : article.getAuthorId())));
        vo.put("content", article.getContent());
        return vo;
    }

    public Map<String, Object> articleSave(Map<String, Object> body) {
        String title = str(body, "title");
        if (title == null) {
            throw new BizException("文章标题不能为空");
        }
        Long categoryId = longVal(body, "categoryId", null);
        if (categoryId == null) {
            throw new BizException("请选择分类");
        }
        if (categoryMapper.selectById(categoryId) == null) {
            throw new BizException("分类不存在");
        }

        int status = intVal(body, "status", 1);
        KnowledgeArticle article = new KnowledgeArticle();
        // id 由后端生成，authorId 从 token 取，防止伪造作者
        article.setId(UUID.randomUUID().toString());
        article.setCategoryId(categoryId);
        article.setTitle(title);
        article.setSummary(str(body, "summary"));
        article.setContent(str(body, "content") == null ? "" : str(body, "content"));
        article.setCoverImage(str(body, "coverImage") == null ? "" : str(body, "coverImage"));
        article.setTags(str(body, "tags"));
        article.setAuthorId(UserContext.require());
        article.setReadCount(0);
        article.setStatus(status);
        article.setPublishedAt(status == 1 ? Times.now() : null);
        articleMapper.insert(article);

        return articleVO(articleMapper.selectById(article.getId()), categoryNameMap(),
                userNames(List.of(article.getAuthorId())));
    }

    public Map<String, Object> articleUpdate(Map<String, Object> body) {
        String id = str(body, "id");
        KnowledgeArticle article = id == null ? null : articleMapper.selectById(id);
        if (article == null) {
            throw new BizException("文章不存在");
        }

        Integer status = intVal(body, "status", null);
        if (status != null) {
            // 第一次发布时补发布时间；下线时保留，方便前端展示
            if (status == 1 && !Integer.valueOf(1).equals(article.getStatus()) && article.getPublishedAt() == null) {
                article.setPublishedAt(Times.now());
            }
            article.setStatus(status);
        }
        Long categoryId = longVal(body, "categoryId", null);
        if (categoryId != null) {
            article.setCategoryId(categoryId);
        }
        if (str(body, "title") != null) {
            article.setTitle(str(body, "title"));
        }
        if (body.containsKey("summary")) {
            article.setSummary(str(body, "summary"));
        }
        if (body.containsKey("content")) {
            article.setContent(str(body, "content"));
        }
        if (body.containsKey("coverImage")) {
            article.setCoverImage(str(body, "coverImage"));
        }
        if (body.containsKey("tags")) {
            article.setTags(str(body, "tags"));
        }
        articleMapper.updateById(article);

        return articleVO(articleMapper.selectById(id), categoryNameMap(),
                userNames(List.of(article.getAuthorId() == null ? -1L : article.getAuthorId())));
    }

    public Map<String, Object> articleStatus(String id, Integer status) {
        KnowledgeArticle article = id == null ? null : articleMapper.selectById(id);
        if (article == null) {
            throw new BizException("文章不存在");
        }
        if (Integer.valueOf(1).equals(status) && article.getPublishedAt() == null) {
            article.setPublishedAt(Times.now());
        }
        article.setStatus(status);
        articleMapper.updateById(article);
        return articleVO(articleMapper.selectById(id), categoryNameMap(),
                userNames(List.of(article.getAuthorId() == null ? -1L : article.getAuthorId())));
    }

    public void articleDelete(String id) {
        if (id == null || articleMapper.selectById(id) == null) {
            throw new BizException("文章不存在");
        }
        articleMapper.deleteById(id);
    }

    /* ---------------- 内部工具 ---------------- */

    private List<KnowledgeCategory> allCategories() {
        return categoryMapper.selectList(new LambdaQueryWrapper<KnowledgeCategory>()
                .orderByDesc(KnowledgeCategory::getSortOrder)
                .orderByAsc(KnowledgeCategory::getId));
    }

    private Map<Long, String> categoryNameMap() {
        return allCategories().stream()
                .collect(Collectors.toMap(KnowledgeCategory::getId, KnowledgeCategory::getCategoryName, (a, b) -> a));
    }

    private Map<Long, String> userNames(List<Long> ids) {
        List<Long> distinct = ids.stream().filter(java.util.Objects::nonNull).distinct().toList();
        if (distinct.isEmpty()) {
            return Map.of();
        }
        return userMapper.selectBatchIds(distinct).stream()
                .collect(Collectors.toMap(User::getId,
                        u -> u.getNickname() == null ? u.getUsername() : u.getNickname(), (a, b) -> a));
    }

    private Map<String, Object> categoryVO(KnowledgeCategory c) {
        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("id", c.getId());
        vo.put("parentId", c.getParentId());
        vo.put("categoryName", c.getCategoryName());
        vo.put("categoryCode", c.getCategoryCode());
        vo.put("description", c.getDescription());
        vo.put("sortOrder", c.getSortOrder());
        vo.put("status", c.getStatus());
        return vo;
    }

    /** 列表 VO：不带正文，补上分类名 / 作者名（相当于 SQL 里的 JOIN） */
    private Map<String, Object> articleVO(KnowledgeArticle a, Map<Long, String> categoryNames,
                                          Map<Long, String> authorNames) {
        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("id", a.getId());
        vo.put("categoryId", a.getCategoryId());
        vo.put("categoryName", a.getCategoryId() == null ? null : categoryNames.get(a.getCategoryId()));
        vo.put("title", a.getTitle());
        vo.put("summary", a.getSummary());
        vo.put("coverImage", a.getCoverImage());
        vo.put("tags", a.getTags());
        vo.put("authorId", a.getAuthorId());
        vo.put("authorName", a.getAuthorId() == null ? null : authorNames.get(a.getAuthorId()));
        vo.put("readCount", a.getReadCount());
        vo.put("status", a.getStatus());
        vo.put("publishedAt", a.getPublishedAt());
        vo.put("createdAt", a.getCreatedAt());
        vo.put("updatedAt", a.getUpdatedAt());
        return vo;
    }

    private boolean isDescendant(Long candidateId, Long ancestorId) {
        Long current = candidateId;
        int guard = 0;
        while (current != null && current != 0 && guard++ < 100) {
            KnowledgeCategory c = categoryMapper.selectById(current);
            if (c == null || c.getParentId() == null || c.getParentId() == 0) {
                return false;
            }
            if (c.getParentId().equals(ancestorId)) {
                return true;
            }
            current = c.getParentId();
        }
        return false;
    }

    private static String str(Map<String, Object> body, String key) {
        Object v = body.get(key);
        if (v == null) {
            return null;
        }
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? null : s;
    }

    private static Integer intVal(Map<String, Object> body, String key, Integer def) {
        Object v = body.get(key);
        if (v == null || String.valueOf(v).isBlank()) {
            return def;
        }
        try {
            return Integer.valueOf(String.valueOf(v).trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private static Long longVal(Map<String, Object> body, String key, Long def) {
        Object v = body.get(key);
        if (v == null || String.valueOf(v).isBlank()) {
            return def;
        }
        try {
            return Long.valueOf(String.valueOf(v).trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }
}
