<template>
  <el-dialog
    :title="dialogTitle"
    :model-value="props.modelValue"
    width="50%"
    @update:model-value="handleUpdate"
    @close="handleClose"
  >
  <el-form :model="formData" :rules="rules" ref="formRef" label-width="120px">
    <el-form-item label="文章标题" prop="title">
      <el-input v-model="formData.title" placeholder="请输入文章标题" maxlength="200" show-word-limit />
    </el-form-item>
    <el-form-item label="所属分类" prop="categoryId">
      <el-select v-model="formData.categoryId" placeholder="请选择所属分类" style="width: 100%;">
        <el-option v-for="item in props.categories" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
    </el-form-item>
    <el-form-item label="文章摘要" prop="summary">
      <el-input type="textarea" v-model="formData.summary" placeholder="请输入文章摘要(可选)" maxlength="1000" show-word-limit  :rows="4" />
    </el-form-item>

    <el-form-item label="封面图片" prop="coverImage">
      <div class="cover-upload">
        <el-upload
          class="avatar-uploader"
          action="#"
          :show-file-list="false"
          :before-upload="beforeUpload"
          :http-request="handleUpload"
          accept="image/*"
        >
        <div v-if="!imageUrl" class="cover-placeholder">
          <p>点击上传封面图片</p>
        </div>
        <img v-else class="cover-image" :src="imageUrl" alt="封面图片">
        </el-upload>
        <div v-if="imageUrl" class="cover-image-container">
          <el-button type="danger" size="small" @click="handleDelete">移除封面</el-button>
        </div>
      </div>
    </el-form-item>

    <el-form-item label="文章标签" prop="tagArray">
      <el-select
        v-model="formData.tagArray"
        placeholder="请选择标签，或输入后回车新建"
        multiple
        filterable
        allow-create
        default-first-option
        style="width: 100%;"
      >
        <el-option v-for="tag in commonTags" :key="tag" :label="tag" :value="tag" />
      </el-select>
    </el-form-item>

    <el-form-item label="文章内容" prop="content">
      <div class="editor-wrapper">
        <Toolbar
          class="editor-toolbar"
          :editor="editorRef"
          :default-config="toolbarConfig"
          mode="default"
        />
        <Editor
          class="editor-content"
          v-model="formData.content"
          :default-config="editorConfig"
          mode="default"
          @on-created="handleEditorCreated"
        />
      </div>
    </el-form-item>
  </el-form>
  <div v-if="btnPreview">
    <h3>内容预览</h3>
    <div v-html="formData.content"></div>
  </div>
  <template #footer>
    <el-button  @click="handlePreviewClick">{{ !btnPreview ? '预览效果' : '隐藏预览' }}</el-button>
    <el-button @click="handleUpdate(false)">取消</el-button>
    <el-button :loading="submitting" type="primary" @click="handleSubmit">{{ isEdit ? '更新' : '新增' }} 文章</el-button>
  </template>
  </el-dialog>
</template>
<script setup>
import { computed, reactive, ref, shallowRef, watch, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import '@wangeditor/editor/dist/css/style.css'
import { articleDetail, articleSave, articleUpdate, uploadFile } from '@/api/admin'
import { BUSINESS_TYPE } from '@/config'

// 注意：不能对 props 直接 v-model（props 是只读的，赋值会报 target is readonly）。
// 标准做法：:model-value 接收父组件的值，关闭时把新值通过 emit 抛回给父组件。
const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  categories: {
    type: Array,
    default: () => []
  },
  currentArticle: {
    type: Object,
    default: null
  },
})

// success 用来让父组件在保存成功后刷新列表
const emit = defineEmits(['update:modelValue', 'success'])

// el-dialog 内部开关变化时触发，把新值抛回父组件
const handleUpdate = (val) => {
  emit('update:modelValue', val)
}

// 富文本编辑器实例（用 shallowRef 避免深层响应式，wangeditor 官方要求）
const editorRef = shallowRef()

const toolbarConfig = {
  // 排除掉不常用的菜单，保持简洁
  excludeKeys: [
    'group-video',          // 视频
    'fullScreen',           // 全屏
  ],
}

const editorConfig = {
  placeholder: '请输入文章正文内容...',
  // 编辑器内插入图片时也走我们的上传接口
  MENU_CONF: {
    uploadImage: {
      customUpload(file, insertFn) {
        const businessId = crypto.randomUUID()
        uploadFile(file, { businessId, businessType: BUSINESS_TYPE, businessField: 'content' })
          .then((res) => {
            // res 就是 { id, filePath, originalName }，wangeditor 需要 url、alt、href
            insertFn(res.filePath, file.name, res.filePath)
          })
          .catch(() => ElMessage.error('图片上传失败'))
      },
    },
  },
}

const handleEditorCreated = (editor) => {
  editorRef.value = editor
}

// 组件卸载时销毁编辑器，避免内存泄漏
onBeforeUnmount(() => {
  const editor = editorRef.value
  if (editor) editor.destroy()
})

//表单数据
const formRef = ref(null)

// 表单初值单独抽出来，打开弹窗时用它重置，避免残留上一次的输入
const createEmptyForm = () => ({
  title: "",
  content: "",
  coverImage: "",
  categoryId: "",
  summary: "",
  // 标签下拉框是多选，v-model 必须绑定数组；
  // 后端存的是逗号分隔的字符串，提交时再 join 一次
  tagArray: [],
  id: "",
})

const formData = reactive(createEmptyForm())

const dialogTitle = computed(() => (isEdit.value ? '编辑文章' : '新增文章'))

//
const commonTags = [
  '情绪管理', '焦虑', '抑郁', '压力', '睡眠',
  '冥想', '正念', '放松', '心理健康', '自我成长',
  '人际关系', '工作压力', '学习方法', '生活技巧'
]

const rules = reactive({
  title: [
    { required: true, message: '请输入文章标题', trigger: 'blur' },
    { max: 200, message: '文章标题最多200个字符', trigger: 'blur' }
  ],
  categoryId: [
    { required: true, message: '请选择所属分类', trigger: 'change' }
  ],
  summary: [
    { max: 1000, message: '文章摘要最多1000个字符', trigger: 'blur' }
  ]
})

const imageUrl = ref('')

// 把一篇文章的数据灌进表单。新增传 {}，编辑传接口返回的详情
const fillForm = (article) => {
  Object.assign(formData, createEmptyForm(), {
    id: article.id ?? '',
    title: article.title ?? '',
    categoryId: article.categoryId ?? '',
    summary: article.summary ?? '',
    content: article.content ?? '',
    coverImage: article.coverImage ?? '',
    // 后端存的是逗号分隔字符串，标签多选框必须绑数组
    tagArray: article.tags ? article.tags.split(',').filter(Boolean) : [],
  })
  imageUrl.value = formData.coverImage
}

// 每次打开都重置，否则第二次打开会看到上次填的内容
watch(() => props.modelValue, async (visible) => {
  if (!visible) return
  fillForm({})
  // 弹窗内容首次打开时才渲染，此时 formRef 可能还是 null
  formRef.value?.clearValidate()

  // 列表接口不返回 content，编辑时正文得单独取一次详情
  if (!props.currentArticle?.id) return
  try {
    fillForm(await articleDetail(props.currentArticle.id))
  } catch {
    ElMessage.error('文章详情加载失败')
    emit('update:modelValue', false)
  }
})

const handleClose = () => {
  // 关掉时清掉校验红字，下次打开是干净的
  formRef.value?.clearValidate()
}

const submitting = ref(false)

const handlePreviewClick = () => {
  btnPreview.value = !btnPreview.value
}

const handleSubmit = async () => {
  if (!formRef.value) return
  // validate 校验不通过会 reject，这里直接中断，错误提示由表单自己显示
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitting.value = true
  try {
    const payload = {
      title: formData.title,
      categoryId: formData.categoryId,
      summary: formData.summary,
      content: formData.content,
      coverImage: formData.coverImage,
      tags: formData.tagArray.join(','),
    }
    // 编辑必须带上 id 走更新接口，否则 save 会又新增一篇
    const res = isEdit.value
      ? await articleUpdate({ ...payload, id: formData.id })
      : await articleSave(payload)
    // 响应拦截器对业务失败（code !== 200）不会 reject，而是把整个 axios 响应返回，
    // 所以这里判断拿到的是不是文章对象，免得失败还提示"保存成功"
    if (!res?.id) {
      ElMessage.error('保存失败')
      return
    }
    ElMessage.success('保存成功')
    emit('update:modelValue', false)
    emit('success')
  } catch {
    ElMessage.error('保存失败')
  } finally {
    submitting.value = false
  }
}

// 上传前校验：必须是图片且小于 5MB，返回 false 会中止上传
const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  const isLt5MB = file.size < 5 * 1024 * 1024

  if (!isImage) {
    ElMessage.error('请上传图片文件')
    return false
  }
  if (!isLt5MB) {
    ElMessage.error('图片大小不能超过5MB')
    return false
  }
  return true
}

// 自定义上传（el-upload 不再走 action，而是调这个函数）
// 必须遵守它的回调契约：成功调 onSuccess，失败调 onError，
// 否则组件内部状态不更新（一直转圈或表现为没反应）
const handleUpload = async ({ file, onSuccess, onError }) => {
  try {
    const businessId = crypto.randomUUID()
    const fileRes = await uploadFile(file, {
      businessId: businessId,
      businessType: BUSINESS_TYPE,
      businessField: 'cover',
    })
    // 响应拦截器已把外层 data 剥掉，这里拿到的就是 { id, filePath, originalName }
    imageUrl.value = fileRes.filePath
    formData.coverImage = fileRes.filePath
    ElMessage.success('封面上传成功')
    onSuccess(fileRes)
  } catch (err) {
    ElMessage.error('封面上传失败')
    onError(err)
  }
}
const handleDelete = () => {
  imageUrl.value = ''
  formData.coverImage = ''
}

// 预览开关。之前初始值是字符串 '预览效果'（恒为 truthy），导致预览区一打开就常驻
const btnPreview = ref(false)

// 是否是编辑模式
const isEdit = computed(() => !!props.currentArticle?.id)
</script>

<style scoped lang="scss">
/* 富文本编辑器：工具栏在上方、内容区在下方，整体固定高度，超出滚动 */
.editor-wrapper {
  width: 100%;
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
  overflow: hidden;
}
.editor-toolbar {
  border-bottom: 1px solid var(--el-border-color);
}
.editor-content {
  height: 300px;
  overflow-y: auto;
}
.cover-upload {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}
.cover-placeholder {
  width: 200px;
  height: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #a89e86;
  background: #faf8f0;
  border: 1px dashed #e2d9bf;
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.2s;

  p {
    margin: 0;
    font-size: 13px;
  }

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
  }
}
.cover-image {
  width: 200px;
  height: 120px;
  display: block;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
}
</style>
