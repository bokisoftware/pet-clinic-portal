using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace PetPortal.BuildingBlocks.Testing.Architecture;

public abstract class CodeRuleTests(string solutionFileName)
{
    private static readonly HashSet<SyntaxKind> CommentKinds =
    [
        SyntaxKind.SingleLineCommentTrivia,
        SyntaxKind.MultiLineCommentTrivia,
        SyntaxKind.SingleLineDocumentationCommentTrivia,
        SyntaxKind.MultiLineDocumentationCommentTrivia,
    ];

    private static readonly string[] SourceRoots = ["src", "tests"];

    private string Root { get; } = SourceTree.RootOf(solutionFileName);

    [Fact]
    public void Source_files_contain_no_comments()
    {
        var violations = SourceRoots
            .SelectMany(folder => SourceTree.CSharpFiles(Root, folder))
            .SelectMany(file => CommentLines(Parse(file)).Select(line => $"{Path.GetRelativePath(Root, file)}:{line}"))
            .ToList();

        violations.ShouldBeEmpty();
    }

    [Fact]
    public void Each_file_declares_one_top_level_type()
    {
        var violations = SourceRoots
            .SelectMany(folder => SourceTree.CSharpFiles(Root, folder, includeMigrations: false))
            .Where(file => TopLevelTypes(Parse(file)) > 1)
            .Select(file => Path.GetRelativePath(Root, file))
            .ToList();

        violations.ShouldBeEmpty();
    }

    [Fact]
    public void The_checks_see_every_comment_kind_and_only_top_level_types()
    {
        const string source = """
            /// <summary>doc</summary>
            namespace N;
            public sealed record A(int X);
            public static class B
            {
                // line
                /* block */
                /** doc block */
                private sealed class Nested;
            }
            """;
        var tree = CSharpSyntaxTree.ParseText(source);

        CommentLines(tree).Count.ShouldBe(4);
        TopLevelTypes(tree).ShouldBe(2);
    }

    private static SyntaxTree Parse(string file) => CSharpSyntaxTree.ParseText(File.ReadAllText(file), path: file);

    private static List<int> CommentLines(SyntaxTree tree) =>
        tree.GetRoot()
            .DescendantTrivia(descendIntoTrivia: true)
            .Where(trivia => CommentKinds.Contains(trivia.Kind()))
            .Select(trivia => trivia.GetLocation().GetLineSpan().StartLinePosition.Line + 1)
            .ToList();

    private static int TopLevelTypes(SyntaxTree tree) =>
        tree.GetRoot()
            .DescendantNodes(node => node is CompilationUnitSyntax or BaseNamespaceDeclarationSyntax)
            .Count(node => node is BaseTypeDeclarationSyntax or DelegateDeclarationSyntax);
}
